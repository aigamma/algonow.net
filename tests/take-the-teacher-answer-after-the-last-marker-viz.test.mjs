// The lesson animation must replay the real parsers: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, labelShipped, clean, cleanFirstLine, read, collect, short, shown, ruleText,
  X_STRIP, STRIP_FULL, X_SHIPPED, X_RULE, rowY, W, H } from '../scenarios/take-the-teacher-answer-after-the-last-marker/visuals/answerMarkerModel.js';
import { piecesOf, DROP, GAP, HEAD_H, CHAR, X_ID } from '../scenarios/take-the-teacher-answer-after-the-last-marker/visuals/answerMarkerModel.js';
import { frame as frameOf, momentsOf } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const picture = (seconds) => frameOf(W, H, scene, drawScene, seconds);
const ROWS = trace.outputs;
const stripEnd = (place) => X_STRIP + TEXTS[place].length * SCALE;
const rowRects = (drawn, place, color, h = 10, dy = 5) => drawn.rects.filter((rect) => rect.color === color && rect.h === h && near(rect.y, rowY(place) + dy));
// The texts of the column of the rule in one row: where it stands, and below it as far as a falling piece goes.
const ruleTexts = (drawn, place) => drawn.texts.filter((entry) => entry.x >= X_RULE - 1e-6 && entry.y >= rowY(place) + 14 - 1e-6 && entry.y <= rowY(place) + 14 + DROP + 1e-6);

test('each strip grows from its start to the length of its text, one output after another, and a tick stands once the strip has reached it', () => {
  const started = TEXTS.map(() => Infinity);
  const done = TEXTS.map(() => Infinity);
  const sizes = TEXTS.map(() => new Set());
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = picture(t);
    TEXTS.forEach((text, place) => {
      const strips = rowRects(drawn, place, STRIP);
      const ticked = drawn.rects.filter((rect) => rect.w === 2 && rect.h === 16 && near(rect.y, rowY(place) + 2)).map((rect) => rect.x);
      if (!strips.length) { assert.equal(ticked.length, 0, `row ${place}: no tick before its strip`); return; }
      assert.equal(strips.length, 1);
      const [strip] = strips;
      assert.ok(near(strip.x, X_STRIP) && strip.w <= text.length * SCALE + 1e-6, `row ${place}: from the start, and never past the end of its text`);
      const reached = ROWS[place].markers.filter((at) => at * SCALE <= strip.w + 1e-9).map((at) => X_STRIP + at * SCALE);
      assert.deepEqual(ticked, reached, `row ${place}: a tick at every marker the strip has reached, and only there, at ${t.toFixed(2)}`);
      started[place] = Math.min(started[place], t);
      if (near(strip.w, text.length * SCALE)) done[place] = Math.min(done[place], t);
      else sizes[place].add(strip.w.toFixed(1));
    });
  }
  for (let place = 1; place < TEXTS.length; place += 1) assert.ok(started[place] > started[place - 1], `row ${place} starts after row ${place - 1}`);
  sizes.forEach((seen, place) => assert.ok(seen.size >= 4, `row ${place}: seen growing, at ${seen.size} lengths`));
  const took = (place) => done[place] - started[place];
  assert.ok(took(2) > 2 * took(11), 'a long output takes longer to write out than a short one');
});

test('as shipped, the red grows from the first marker to the end of the strip, and only then does the text it took leave the end of the strip for its column', () => {
  const places = TEXTS.map(() => new Set());
  for (const t of momentsOf(timeline, 'shipped', 0.02)) {
    const drawn = picture(t);
    let arrived = 0;
    TEXTS.forEach((text, place) => {
      const { from, text: took } = ROWS[place].shipped;
      const red = rowRects(drawn, place, RED);
      const moving = drawn.texts.filter((entry) => entry.text === took && near(entry.y, rowY(place) + 14));
      if (red.length) {
        assert.equal(red.length, 1);
        assert.ok(near(red[0].x, X_STRIP + from * SCALE) && red[0].x + red[0].w <= stripEnd(place) + 1e-6, `row ${place}: red from the first marker, never past the end`);
        if (red[0].w < (text.length - from) * SCALE - 1e-6) assert.equal(moving.length, 0, `row ${place}: the text waits for the red to reach the end, at ${t.toFixed(2)}`);
      } else assert.equal(moving.length, 0, `row ${place}: no text before the red`);
      for (const entry of moving) {
        assert.ok(entry.x >= stripEnd(place) + GAP - 1e-6 && entry.x <= X_SHIPPED + 1e-9, `row ${place}: between the end of its strip and its column`);
        places[place].add(entry.x.toFixed(1));
        if (near(entry.x, X_SHIPPED) && entry.alpha === 1) arrived += 1;
      }
    });
    const line = drawn.texts.find((entry) => entry.text.startsWith('as shipped, after the first marker'));
    if (line) assert.equal(arrived, TEXTS.length, `the line of what shipped waits for every label, at ${t.toFixed(2)}`);
  }
  places.forEach((seen, place) => assert.ok(seen.size >= 5, `row ${place}: the text is seen on its way, at ${seen.size} places`));
});

test('a reading head runs back from the end of each output to its last marker, or to its start, and only then does the part after the marker grow green and the text after it appear', () => {
  const heads = TEXTS.map(() => []);
  const greens = TEXTS.map(() => new Set());
  for (const t of momentsOf(timeline, 'last', 0.02)) {
    const drawn = picture(t);
    TEXTS.forEach((text, place) => {
      const { markers, rule } = ROWS[place];
      const stop = X_STRIP + (markers.length ? markers[markers.length - 1] : 0) * SCALE;
      const head = drawn.rects.filter((rect) => rect.w === 2 && rect.h === HEAD_H && near(rect.y, rowY(place) - 1));
      const green = rowRects(drawn, place, GREEN);
      const written = ruleTexts(drawn, place);
      if (head.length) {
        assert.equal(head.length, 1);
        assert.ok(head[0].x >= stop - 1e-6 && head[0].x <= stripEnd(place) + 1e-6, `row ${place}: the head keeps between the last marker and the end`);
        assert.deepEqual([green.length, written.length], [0, 0], `row ${place}: nothing is taken while the head searches, at ${t.toFixed(2)}`);
        heads[place].push(head[0].x);
      }
      if (green.length) {
        assert.ok(rule.from !== null && head.length === 0, `row ${place}: green only once the head has found a marker`);
        assert.ok(near(green[0].x, X_STRIP + rule.from * SCALE) && green[0].x + green[0].w <= stripEnd(place) + 1e-6, `row ${place}: from just after the last marker to the end`);
        if (green[0].w < stripEnd(place) - green[0].x - 1e-6) assert.equal(written.length, 0, `row ${place}: the text after the marker waits for the green`);
        else greens[place].add('full');
        greens[place].add(green[0].w.toFixed(1));
      }
      for (const entry of written) assert.equal(entry.text, rule.from === null ? `set aside: ${rule.reason}` : rule.after, `row ${place}`);
    });
  }
  heads.forEach((seen, place) => {
    const stop = X_STRIP + (ROWS[place].markers.length ? ROWS[place].markers[ROWS[place].markers.length - 1] : 0) * SCALE;
    assert.ok(new Set(seen.map((x) => x.toFixed(1))).size >= 4, `row ${place}: the head is seen on its way`);
    seen.forEach((x, index) => index === 0 || assert.ok(x <= seen[index - 1] + 1e-9, `row ${place}: the head only runs back`));
    assert.ok(seen[0] > stripEnd(place) - 6 && seen[seen.length - 1] < stop + 6, `row ${place}: from the end to the marker`);
  });
  greens.forEach((seen, place) => assert.ok(ROWS[place].rule.from === null ? seen.size === 0 : seen.size >= 4 && seen.has('full'), `row ${place}: green grows only where there is a marker`));
  assert.ok(heads[8][heads[8].length - 1] < X_STRIP + 6, 'without a marker, the head searches the whole output');
});

test('cleaning, what clean removes falls away on both sides and the answer closes up to the left, in small letters', () => {
  const closing = TEXTS.map(() => new Set());
  const falling = TEXTS.map(() => new Set());
  ROWS.forEach((row, place) => {
    if (row.rule.from === null) return;
    const { head, core, tail } = piecesOf(TEXTS[place].slice(row.rule.from));
    assert.deepEqual([head + core + tail, core.toLowerCase()], [row.rule.after, row.rule.cleaned], `row ${place}: the pieces are the text, and the answer is what clean returns`);
  });
  for (const t of momentsOf(timeline, 'clean', 0.02)) {
    const drawn = picture(t);
    ROWS.forEach((row, place) => {
      const written = ruleTexts(drawn, place);
      if (row.rule.from === null) { assert.deepEqual(written.map((entry) => entry.text), ['set aside: no marker'], 'without a marker there is nothing to clean'); return; }
      const { head, core, tail } = piecesOf(TEXTS[place].slice(row.rule.from));
      if (written.length === 1) { assert.ok([row.rule.after, row.rule.cleaned].includes(written[0].text) && near(written[0].x, X_RULE)); return; }
      assert.equal(written.length, 3, `row ${place} at ${t.toFixed(2)}`);
      const [before, after, answer] = written;
      assert.deepEqual([before.text, after.text], [head, tail]);
      assert.ok([core, core.toLowerCase()].includes(answer.text), `row ${place}: the answer`);
      assert.ok(near(before.x, X_RULE) && near(before.y, after.y) && before.y >= rowY(place) + 14 - 1e-9 && before.alpha <= 1, `row ${place}: what is removed falls from where it stood`);
      assert.ok(near(after.x, X_RULE + (head.length + core.length) * CHAR), `row ${place}: what follows the answer falls from its place`);
      assert.ok(near(answer.y, rowY(place) + 14) && answer.x >= X_RULE - 1e-9 && answer.x <= X_RULE + head.length * CHAR + 1e-9, `row ${place}: the answer closes up along its line`);
      closing[place].add(answer.x.toFixed(2));
      falling[place].add(before.y.toFixed(2));
    });
  }
  ROWS.forEach((row, place) => row.rule.from === null || assert.ok(closing[place].size >= 4 && falling[place].size >= 4, `row ${place}: seen closing up and falling away`));
});

test('checking, a label turns green where it stands, and a word that is not one is struck out in red and falls away before its reason appears', () => {
  const strikes = TEXTS.map(() => new Set());
  const colors = TEXTS.map(() => []);
  const reasonAt = TEXTS.map(() => Infinity);
  const struckAt = TEXTS.map(() => Infinity);
  for (const t of momentsOf(timeline, 'check', 0.02)) {
    const drawn = picture(t);
    ROWS.forEach((row, place) => {
      const written = ruleTexts(drawn, place);
      const struck = drawn.rects.filter((rect) => rect.color === RED && rect.h === 2 && rect.x >= X_RULE - 1e-6 && rect.y > rowY(place) && rect.y < rowY(place) + 21);
      if (row.rule.label !== null) {
        assert.equal(struck.length, 0, `row ${place}: a label is never struck out`);
        assert.equal(written.length, 1);
        assert.ok(written[0].text === row.rule.label && near(written[0].x, X_RULE) && near(written[0].y, rowY(place) + 14), `row ${place}: a label stays where it stands`);
        colors[place].push(written[0].color);
        return;
      }
      if (row.rule.from === null) { assert.deepEqual(written.map((entry) => entry.text), ['set aside: no marker']); return; }
      const word = written.find((entry) => entry.text === row.rule.cleaned);
      const reason = written.find((entry) => entry.text === `set aside: ${row.rule.reason}`);
      for (const line of struck) {
        assert.ok(word && near(line.x, X_RULE) && near(line.y, word.y - 4) && line.w <= row.rule.cleaned.length * CHAR + 1e-9, `row ${place}: the line strikes through the word, and goes with it`);
        strikes[place].add(line.w.toFixed(1));
        if (near(line.w, row.rule.cleaned.length * CHAR)) struckAt[place] = Math.min(struckAt[place], t);
      }
      if (word && word.y > rowY(place) + 14 + 1e-9) assert.ok(struckAt[place] <= t, `row ${place}: the word falls only once it is struck out`);
      if (reason && reason.alpha > 0) reasonAt[place] = Math.min(reasonAt[place], t);
      if (word && reason) assert.ok(word.alpha < 0.6 || reason.alpha < 0.6, `row ${place}: the word and its reason are never both clear at once`);
    });
  }
  ROWS.forEach((row, place) => {
    if (row.rule.label !== null) {
      const turned = colors[place].indexOf(GREEN);
      assert.ok(turned > 0 && colors[place].slice(0, turned).every((color) => color === INK) && colors[place].slice(turned).every((color) => color === GREEN), `row ${place}: white, then green for good`);
    } else if (row.rule.from !== null) {
      assert.ok(strikes[place].size >= 4 && struckAt[place] < reasonAt[place] && reasonAt[place] < Infinity, `row ${place}: struck out, then the reason`);
    }
  });
});

test('the lines of totals drop into place, each in its own step', () => {
  for (const [kind, start, y] of [['shipped', 'as shipped, after the first marker', 356], ['totals', 'with the rule, after the last marker', 374], ['practice', 'practice: with a note', 392]]) {
    const heights = [];
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const line = picture(t).texts.find((entry) => entry.text.startsWith(start));
      if (line) { assert.ok(near(line.x, X_ID) && line.y <= y + 1e-9 && line.y >= y - DROP - 1e-9, `${kind}: it drops from just above its place`); heights.push(line.y); }
    }
    heights.forEach((height, index) => index === 0 || assert.ok(height >= heights[index - 1] - 1e-9, `${kind}: only down`));
    assert.ok(new Set(heights.map((height) => height.toFixed(2))).size >= 5 && near(heights[heights.length - 1], y), `${kind}: seen dropping, and at rest in its place`);
  }
});
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of twelve outputs (alternate-inputs.json): a teacher that reads
// the sentiment of product reviews, with three labels, where the marker stands twice in three outputs and two answers
// are mixed, which is not a label; then a teacher that sends the tickets of an IT desk to one of five teams, where the
// marker stands twice in four outputs, once where the user wrote it, and no two labels that shipped are the same. Their
// traces (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold each
// to what the lesson's own outputs are held to, against what is worked out here apart from the model: the markers and
// the cleaning by patterns, the label of the rule by the walk back from the end, the practice line by line, the
// captions, and the picture, written again from the published steps.
import { createHash } from 'node:crypto';
import { micro, motionRecorder } from './helpers/lesson-motion.mjs';
import { PREFIX, INPUT, MARKER as MODEL_MARKER, COUNT, MORE, ID, RULE, LABEL, SHORTEST, ALPHABET } from '../scenarios/take-the-teacher-answer-after-the-last-marker/visuals/answerMarkerModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's outputs");
const FURTHER_LABELS = ['the reviews', 'the desk'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frameOf(W, H, replay.at, drawScene, seconds);
const BEATS = ['intro', 'shipped', 'last', 'clean', 'check', 'totals', 'practice'];
const SECONDS = { intro: 4.4, shipped: 4.6, last: 4.4, clean: 4.2, check: 4.6, totals: 4.2, practice: 4.4 };
const BG_COLOR = '#0d1119', AMBER_COLOR = '#f0b94b';
const TITLE = 'twelve outputs of the teacher, and where each way finds the label';

// The outputs hold printable ASCII and line ends alone, as the limits see to it, so the white space that Python strips
// is the space and the line end. Each part of the trace is worked out here with patterns, apart from the model's loops.
const WHITE_ENDS = /^[ \n]+|[ \n]+$/g;
const CLEAN_ENDS = /^[ .\n]+|[ .\n]+$/g;
const smallAgain = (text) => text.replace(/[A-Z]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 32));
// repr, written again: in single quotes, with a line end and a backslash each as two signs.
const reprAgain = (text) => `'${text.replace(/[\\\n]/g, (char) => (char === '\n' ? '\\n' : '\\\\'))}'`;
const innerAgain = (text) => reprAgain(text).slice(1, -1);
const shortAgain = (text, width) => {
  const line = text.replace(/\n/g, ' / ');
  return line.length > width ? `${line.slice(0, width - 3)}...` : line;
};
const markersAgain = (text) => Array.from(text.matchAll(/Answer:/g), (match) => match.index);
const lastAfter = (text) => {
  const places = markersAgain(text);
  return places.length ? text.slice(places[places.length - 1] + 7) : null;
};
const cleanAgain = (after) => smallAgain(after.replace(CLEAN_ENDS, ''));
// The practice answer's clean, line by line: the first line that holds a character other than a space, without the
// spaces and full stops around it, in small letters.
const firstLineAgain = (after) => smallAgain((after.split('\n').find((line) => /[^ ]/.test(line)) ?? '').replace(/^[ .]+|[ .]+$/g, ''));
// The answers that clean changes beyond the spaces and line ends around them, in the order of the outputs: the ticket,
// the answer as the teacher wrote it without those, and what clean gives back.
const examplesAgain = (input) => input.outputs.flatMap(([ticket, text]) => {
  const after = lastAfter(text);
  if (after === null) return [];
  const written = after.replace(WHITE_ENDS, '');
  const cleaned = cleanAgain(after);
  return written === cleaned ? [] : [{ ticket, written, cleaned }];
});
// A note under the answer: after the last marker, two lines at least that hold a character other than a space.
const notedAgain = (text) => {
  const after = lastAfter(text);
  return after !== null && after.split('\n').filter((line) => /[^ ]/.test(line)).length >= 2;
};
// The trace, worked out another way than the model: the markers by a pattern, what shipped by a pattern after the first
// of them, the label of the rule and its reason by the walk back from the end (readFromTheEnd), the text after the last
// marker written by reprAgain and cleaned by a pattern, and the practice counted with the walk back and line by line.
const WORKED = new WeakMap();
const workedOut = (input) => {
  if (WORKED.has(input)) return WORKED.get(input);
  const { labels } = input;
  const took = input.outputs.map(([, text]) => {
    const places = markersAgain(text);
    return (places.length ? text.slice(places[0] + 7) : text).replace(WHITE_ENDS, '');
  });
  const outputs = input.outputs.map(([ticket, text], place) => {
    const places = markersAgain(text);
    const after = lastAfter(text);
    const [label, reason] = readFromTheEnd(text, labels);
    return {
      ticket, length: text.length, markers: places,
      shipped: { from: places.length ? places[0] + 7 : 0, text: shortAgain(took[place], 31), known: labels.includes(took[place]) },
      rule: { from: after === null ? null : text.length - after.length, after: after === null ? null : reprAgain(after), cleaned: after === null ? null : cleanAgain(after), label, reason },
    };
  });
  const kept = outputs.filter((row) => row.rule.label !== null);
  const everyone = [...input.outputs, ...input.practice.more].map(([, text]) => text);
  const keptAfter = everyone.filter((text) => lastAfter(text) !== null && labels.includes(firstLineAgain(lastAfter(text)))).length;
  const worked = {
    marker: 'Answer:', labels: [...labels], outputs,
    shipped: { examples: outputs.length, different: new Set(took).size, known: took.filter((text) => labels.includes(text)).length },
    rule: { kept: kept.length, different: new Set(kept.map((row) => row.rule.label)).size, rejected: outputs.length - kept.length },
    practice: { outputs: everyone.length, before: everyone.filter((text) => readFromTheEnd(text, labels)[0] !== null).length, after: keptAfter, rejected: everyone.length - keptAfter },
  };
  WORKED.set(input, worked);
  return worked;
};
const traceHolds = (built, input, label) => assert.deepEqual(built, workedOut(input), `${label}: the trace is what the patterns and the walk back from the end give`);

// The captions' claims, checked by the lesson's functions, called as the lesson calls them: what shipped is whatever
// follows the first marker, and the whole output without one, red where it is not a label; the rule reads what
// follows the last marker, and where the marker stands twice, a piece of the reasoning between the two is left out;
// clean removes the spaces, line ends and full stops around the answer and makes capitals small, and exactly two
// answers change beyond the spaces and line ends around them, each written on one line, both into one answer; only a
// label is kept, and each output set aside has its reason; and the practice brings a note under an answer, which the
// practice answer reads past.
const claimsHold = (input, label) => {
  const w = workedOut(input);
  const { labels } = input;
  input.outputs.forEach(([ticket, text], place) => {
    const row = w.outputs[place];
    const where = `${label}, ${ticket}`;
    const first = text.indexOf(MARKER);
    const took = (first < 0 ? text : text.slice(first + MARKER.length)).replace(WHITE_ENDS, '');
    assert.equal(labelShipped(text, MARKER), took, `${where}: as shipped, whatever follows the first marker, and the whole output without one`);
    assert.deepEqual([row.shipped.text, row.shipped.known], [short(took, 31), labels.includes(took)], `${where}: red in the column of what shipped where it is not a label`);
    assert.deepEqual(read(text, labels, MARKER), readFromTheEnd(text, labels), `${where}: the rule reads from the last marker`);
    if (row.markers.length === 2) {
      assert.ok(/[^ \n]/.test(text.slice(row.markers[0] + 7, row.markers[1])), `${where}: a piece of the reasoning between the two markers, which the rule leaves out`);
      assert.equal(row.rule.from, row.markers[1] + 7, `${where}: the rule reads after the second`);
    }
    const after = lastAfter(text);
    if (after !== null) {
      assert.deepEqual([clean(after), shown(after)], [cleanAgain(after), reprAgain(after)], `${where}: clean, and the text after the marker as Python shows it`);
      assert.ok(!/[\n\\]/.test(clean(after)), `${where}: the answer is written alike before and after it is cleaned`);
    }
    const [kept, reason] = read(text, labels, MARKER);
    if (kept !== null) assert.ok(labels.includes(kept), `${where}: only a label is kept`);
    else assert.equal(reason, after === null ? 'no marker' : 'not a label', `${where}: each output set aside has its reason`);
  });
  const examples = examplesAgain(input);
  assert.equal(examples.length, 2, `${label}: exactly two answers that clean changes, which the caption names`);
  assert.ok(examples.every((example) => !example.written.includes('\n') && clean(example.written) === example.cleaned), `${label}: each on one line, and cleaned`);
  assert.equal(examples[0].cleaned, examples[1].cleaned, `${label}: both become one answer`);
  const [keptPairs, rejectedPairs] = collect(input.outputs, labels, MARKER);
  assert.deepEqual([keptPairs.length, new Set(keptPairs.map(([, one]) => one)).size, rejectedPairs.length], [w.rule.kept, w.rule.different, w.rule.rejected], `${label}: the totals of the rule`);
  assert.deepEqual([keptPairs, rejectedPairs], [w.outputs.filter((row) => row.rule.label !== null).map((row) => [row.ticket, row.rule.label]),
    w.outputs.filter((row) => row.rule.label === null).map((row) => [row.ticket, row.rule.reason])], `${label}: the pairs to train on and those set aside, each in the order of the outputs`);
  assert.ok(input.practice.more.some(([, text]) => notedAgain(text)), `${label}: a note under an answer in the practice`);
  const everyone = [...input.outputs, ...input.practice.more];
  for (const [ticket, text] of everyone) {
    const after = lastAfter(text);
    if (after !== null) assert.equal(cleanFirstLine(after), firstLineAgain(after), `${label}, ${ticket}: the practice answer reads the first line that holds a text`);
  }
  assert.deepEqual([collect(everyone, labels, MARKER)[0].length, collect(everyone, labels, MARKER, cleanFirstLine)[0].length], [w.practice.before, w.practice.after], `${label}: the practice`);
};

// The captions and the lines at the bottom, written from what is worked out here.
const captionsFor = (input) => {
  const w = workedOut(input);
  const twice = w.outputs.filter((row) => row.markers.length === 2).length;
  const none = w.outputs.filter((row) => row.markers.length === 0).length;
  const [first, second] = examplesAgain(input);
  return [
    `12 outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker Answer: stands: twice in ${twice} outputs, and nowhere in ${none}.`,
    `As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: ${w.shipped.different} different labels, and ${w.shipped.known} examples with one of the ${input.labels.length}.`,
    'The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out.',
    `Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: ${first.written} and ${second.written} are both ${first.cleaned}.`,
    `What is left counts only when it is one of the labels: ${w.rule.rejected} outputs are set aside, each with its reason, and never become a label.`,
    `With the rule there are ${w.rule.kept} examples with ${w.rule.different} different labels, where what shipped wrote ${w.shipped.examples} examples with ${w.shipped.different}.`,
    `Practice variation: the teacher writes a note under its answer. Of ${w.practice.outputs} outputs, ${w.practice.before} are kept before the change, and ${w.practice.after} after it.`,
  ];
};
const linesUnder = (input) => {
  const w = workedOut(input);
  return [
    `as shipped, after the first marker: ${w.shipped.examples} examples with ${w.shipped.different} different labels, and ${w.shipped.known} with one of the ${input.labels.length}`,
    `with the rule, after the last marker and checked: ${w.rule.kept} examples with ${w.rule.different} different labels, and ${w.rule.rejected} set aside`,
    `practice: with a note under the answer in three more outputs, ${w.practice.before} of ${w.practice.outputs} are kept before the change and ${w.practice.after} after`,
  ];
};

// ------------------------------------------------ the conditions of drawing, worked out here

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const holdsJust = (value, names) => isPlain(value) && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...names].sort());
const PLAIN_TICKET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
// The picture that sets the limits, written here again: a ticket from 28 px, before the strips at 70 px; the text of
// the column of the rule from 690 px, before the edge of the canvas at 900 px; in characters of 6.3 px, 0.6 em of the
// 10.5 px text; and each text ends at least 2 px before what follows it.
const CHARACTER = 6.3;
const endsBefore = (from, length, next) => from + CHARACTER * length <= next - 2;
const printable = (char) => char === '\n' || (char >= ' ' && char <= '~');
// The published steps: a strip grows at 160 characters a second, one output 0.18 s after another, from 0.3 s into the
// first step, which lasts 4.4 s; a reading head waits 0.3 s and runs back at 220 characters a second, one output 0.2 s
// after another, from 0.3 s into the third step, which lasts 4.4 s, and then the green grows for 0.4 s where there is a
// marker and the text of the rule appears in 0.25 s.
const writtenOutAt = (place, length) => 0.3 + place * 0.18 + length / 160;
const foundAt = (place, length, last, marked) => 0.3 + place * 0.2 + (0.3 + (length - last) / 220) + (marked ? 0.4 : 0) + 0.25;
// Each is asked only once those before it hold.
const conditionsOf = (input) => {
  const all = () => [...input.outputs, ...input.practice.more];
  const texts = () => input.outputs.map(([, text]) => text);
  const afters = () => texts().map(lastAfter);
  const w = () => workedOut(input);
  const examples = () => examplesAgain(input);
  return [
    ['the input is a marker, labels, outputs and practice', () => holdsJust(input, ['marker', 'labels', 'outputs', 'practice'])],
    ['the marker is the one the functions of solution.py look for', () => input.marker === 'Answer:'],
    ['two labels at least, as the captions count them among several', () => Array.isArray(input.labels) && input.labels.length >= 2],
    ['each label of small letters, written between the quotes of the column of the rule before the edge of the canvas',
      () => input.labels.every((label) => typeof label === 'string' && label.length > 0 && [...label].every((char) => char >= 'a' && char <= 'z') && endsBefore(690, label.length + 2, 900))],
    ['the labels in alphabetical order, each once', () => JSON.stringify([...new Set(input.labels)].sort()) === JSON.stringify(input.labels)],
    ['twelve outputs, as the title counts them', () => Array.isArray(input.outputs) && input.outputs.length === 12],
    ['the practice is more outputs', () => holdsJust(input.practice, ['more'])],
    ['three more, as the line of the practice says', () => Array.isArray(input.practice.more) && input.practice.more.length === 3],
    ['each output a ticket and a text, two texts', () => all().every((one) => Array.isArray(one) && one.length === 2 && one.every((part) => typeof part === 'string'))],
    ['each ticket of plain letters and digits, ending at least 2 px before the strips',
      () => input.outputs.every(([ticket]) => ticket.length > 0 && [...ticket].every((char) => PLAIN_TICKET.includes(char)) && endsBefore(28, ticket.length, 70))],
    ['a ticket for each output', () => new Set(input.outputs.map(([ticket]) => ticket)).size === 12],
    ['each character printable ASCII or a line end', () => all().every(([, text]) => [...text].every(printable))],
    ['each output long enough for its strip to be seen growing', () => texts().every((text) => text.length >= 20)],
    ['each output holds a character other than white space', () => texts().every((text) => /[^ \n]/.test(text))],
    ['each strip written out before the first step ends', () => texts().every((text, place) => writtenOutAt(place, text.length) <= 4.4)],
    ['the marker twice at most in an output', () => texts().every((text) => markersAgain(text).length <= 2)],
    ['a piece of the reasoning between two markers', () => texts().every((text) => {
      const places = markersAgain(text);
      return places.length < 2 || /[^ \n]/.test(text.slice(places[0] + 7, places[1]));
    })],
    ['the marker twice in two outputs at least', () => texts().filter((text) => markersAgain(text).length === 2).length >= 2],
    ['no apostrophe after the last marker', () => afters().every((after) => after === null || !after.includes("'"))],
    ['each text after the last marker, as the column writes it, ending at least 2 px before the edge of the canvas', () => afters().every((after) => after === null || endsBefore(690, reprAgain(after).length, 900))],
    ['an answer after each last marker', () => afters().every((after) => after === null || /[^ .\n]/.test(after))],
    ['no line end and no backslash inside an answer', () => afters().every((after) => after === null || !/[\n\\]/.test(after.replace(CLEAN_ENDS, '')))],
    ['each reading head done, and what the rule finds shown, before the third step ends', () => texts().every((text, place) => {
      const places = markersAgain(text);
      return foundAt(place, text.length, places.length ? places[places.length - 1] : 0, places.length > 0) <= 4.4;
    })],
    ['two different labels at least as shipped', () => w().shipped.different >= 2],
    ['as shipped, no example with one of the labels, or two at least', () => w().shipped.known !== 1],
    ['two outputs kept at least', () => w().rule.kept >= 2],
    ['two different labels kept at least', () => w().rule.different >= 2],
    ['two outputs set aside at least', () => w().rule.rejected >= 2],
    ['exactly two answers that clean changes beyond the spaces and line ends around them', () => examples().length === 2],
    ['each of them written on one line', () => examples().every((example) => !example.written.includes('\n'))],
    ['both one answer once cleaned', () => examples()[0].cleaned === examples()[1].cleaned],
    ['a note under an answer in the practice', () => input.practice.more.some(([, text]) => notedAgain(text))],
  ];
};
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());

// ------------------------------------------------ the drawing, written here again from the published steps

const ramp01 = (t, from, duration) => {
  const p = Math.max(0, Math.min(1, (t - from) / duration));
  return p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p);
};
const easeOf = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clampOf = (value) => Math.max(0, Math.min(1, value));
const lerpOf = (from, to, p) => from + (to - from) * p;
const rowAt = (place) => 78 + 21 * place;
// The text after the last marker as the column writes it, cut where clean cuts it, by a pattern: what is removed before
// the answer, with the opening quote; the answer; and what is removed after it, with the closing quote.
const piecesAgain = (after) => {
  const [, before, answer, behind] = /^([ .\n]*)([\s\S]*?)([ .\n]*)$/.exec(after);
  return { head: `'${innerAgain(before)}`, core: innerAgain(answer), tail: `${innerAgain(behind)}'` };
};
// Where everything stands at a moment, from the published steps alone: in the first step each strip grows as above;
// in the second the red grows over 0.5 s from 0.3 s, one output 0.18 s after another, and then the text that shipped
// moves to its column over 0.6 s, and the line of what shipped comes in over 0.6 s from 3.5 s; in the third each
// reading head runs back as above; in the fourth each answer is cleaned in 0.7 s from 0.3 s, one output 0.2 s after
// another, and in the fifth each is checked in 0.6 s from 0.3 s the same way; the line of the rule comes in over 0.7 s
// from 0.5 s into the totals, and the practice line over 0.7 s from 0.6 s into the practice.
const pacedOf = (replay, moment) => {
  const starts = [];
  let clock = 0;
  for (const kind of BEATS) { starts.push(clock); clock += SECONDS[kind]; }
  const t = Math.max(0, Math.min(moment, clock));
  let index = starts.findIndex((start, place) => t < start + SECONDS[BEATS[place]]);
  if (index < 0) index = BEATS.length - 1;
  const local = t - starts[index];
  const of = (step, from, duration) => {
    const place = BEATS.indexOf(step);
    return index > place ? 1 : (index === place ? ramp01(local, from, duration) : 0);
  };
  const w = workedOut(replay.data);
  const rows = w.outputs.map((row, place) => {
    const last = row.markers.length ? row.markers[row.markers.length - 1] : 0;
    const scanAt = 0.3 + place * 0.2;
    const scanFor = 0.3 + (row.length - last) / 220;
    const marked = row.rule.from !== null;
    return {
      grown: of('intro', 0.3 + place * 0.18, row.length / 160),
      took: of('shipped', 0.3 + place * 0.18, 0.5),
      moved: of('shipped', 0.3 + place * 0.18 + 0.5, 0.6),
      head: last,
      scan: of('last', scanAt, scanFor),
      taken: marked ? of('last', scanAt + scanFor, 0.4) : 0,
      read: of('last', scanAt + scanFor + (marked ? 0.4 : 0), 0.25),
      cleaned: of('clean', 0.3 + place * 0.2, 0.7),
      checked: of('check', 0.3 + place * 0.2, 0.6),
      pieces: marked ? piecesAgain(replay.data.outputs[place][1].slice(row.rule.from)) : null,
    };
  });
  const sum = (key) => rows.reduce((total, row) => total + row[key], 0);
  return {
    t, index, kind: BEATS[index], caption: captionsFor(replay.data)[index], finished: t >= clock, w, rows,
    longest: Math.max(...w.outputs.map((row) => row.length)),
    listed: sum('grown'), shippedRows: sum('moved'), lastRows: sum('read'), cleanRows: sum('cleaned'), checkRows: sum('checked'),
    shippedLine: of('shipped', 3.5, 0.6), ruleLine: of('totals', 0.5, 0.7), practiceLine: of('practice', 0.6, 0.7),
  };
};
const SCENE_KEYS = ['beat', 'beatIndex', 'caption', 'checkRows', 'cleanRows', 'finished', 'labels', 'lastRows', 'listed', 'longest', 'marker', 'outputs', 'practice', 'practiceLine',
  'rows', 'rule', 'ruleLine', 'shipped', 'shippedLine', 'shippedRows', 't'];
const ROW_KEYS = ['checked', 'cleaned', 'grown', 'head', 'moved', 'pieces', 'read', 'scan', 'taken', 'took'];
const microAll = (value) => (typeof value === 'number' ? micro(value) : (Array.isArray(value) ? value.map(microAll)
  : (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, microAll(one)])) : value)));
// The scene the model gives at a moment is where the published steps put everything.
const sceneHolds = (replay, moment) => {
  const paced = pacedOf(replay, moment);
  const now = replay.at(moment);
  const where = `${replay.label} at ${moment.toFixed(2)}`;
  assert.deepEqual(Object.keys(now).sort(), SCENE_KEYS, where);
  assert.deepEqual([now.beatIndex, now.beat, now.caption, now.finished, micro(now.t)], [paced.index, paced.kind, paced.caption, paced.finished, micro(paced.t)], where);
  assert.deepEqual([now.outputs, now.marker, now.labels, now.shipped, now.rule, now.practice, now.longest], [paced.w.outputs, paced.w.marker, paced.w.labels, paced.w.shipped, paced.w.rule, paced.w.practice, paced.longest], where);
  for (const row of now.rows) assert.deepEqual(Object.keys(row).sort(), ROW_KEYS, where);
  assert.deepEqual(microAll(now.rows), microAll(paced.rows), `${where}: how far each output has come in each step`);
  assert.deepEqual(microAll([now.listed, now.shippedRows, now.lastRows, now.cleanRows, now.checkRows, now.shippedLine, now.ruleLine, now.practiceLine]),
    microAll([paced.listed, paced.shippedRows, paced.lastRows, paced.cleanRows, paced.checkRows, paced.shippedLine, paced.ruleLine, paced.practiceLine]), `${where}: the columns and the lines`);
  return paced;
};
// Every text the figure writes at a moment: [text, x, y, colour, alpha, align, size].
const textsAt = (replay, paced) => {
  const out = [];
  const add = (text, x, y, color, alpha = 1, size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, 'left', size]); };
  const scale = 380 / paced.longest;
  add(TITLE, 28, 30, INK, 1, 13);
  add('id', 28, 62, DIM);
  add('the output, with its markers', 70, 62, DIM);
  if (paced.shippedRows > 0) add('as shipped', 466, 62, DIM);
  if (paced.lastRows > 0) add('after the last marker', 690, 62, DIM);
  paced.w.outputs.forEach((row, place) => {
    const state = paced.rows[place];
    if (state.grown <= 0) return;
    const y = rowAt(place);
    const end = 70 + row.length * scale;
    add(row.ticket, 28, y + 14, DIM, clampOf(3 * state.grown));
    if (state.moved > 0) add(row.shipped.text, lerpOf(end + 8, 466, easeOf(state.moved)), y + 14, row.shipped.known ? INK : RED, clampOf(4 * state.moved));
    const { rule } = row;
    if (state.pieces && state.cleaned > 0 && state.cleaned < 1) {
      // What clean removes falls 8 px and fades on both sides, and the answer closes up to the left, in small letters
      // from 0.6 of the way.
      const { head, core, tail } = state.pieces;
      const e = easeOf(state.cleaned);
      add(head, 690, y + 14 + 8 * e, INK, 1 - e);
      add(tail, 690 + CHARACTER * head.length + CHARACTER * core.length, y + 14 + 8 * e, INK, 1 - e);
      add(state.cleaned < 0.6 ? core : smallAgain(core), lerpOf(690 + CHARACTER * head.length, 690, e), y + 14, INK);
    } else if (state.pieces && state.checked > 0 && state.checked < 1) {
      // A label turns green halfway; any other word is struck out by 0.45 of the way, then falls 8 px and fades, and its
      // reason comes in from 0.55.
      if (rule.label !== null) add(state.checked < 0.5 ? rule.cleaned : rule.label, 690, y + 14, state.checked < 0.5 ? INK : GREEN);
      else {
        const gone = easeOf(clampOf((state.checked - 0.45) / 0.55));
        add(rule.cleaned, 690, y + 14 + 8 * gone, INK, 1 - gone);
        add(`set aside: ${rule.reason}`, 690, y + 14, DIM, clampOf((state.checked - 0.55) / 0.45));
      }
    } else if (state.read > 0) {
      const settled = rule.from === null || state.checked >= 1;
      const text = settled ? (rule.label === null ? `set aside: ${rule.reason}` : rule.label) : (state.cleaned >= 1 ? rule.cleaned : rule.after);
      add(text, 690, y + 14, settled ? (rule.label === null ? DIM : GREEN) : INK, state.read);
    }
  });
  const lines = linesUnder(replay.data);
  const fall = (alpha) => 8 * (1 - easeOf(alpha));
  add(lines[0], 28, 356 - fall(paced.shippedLine), RED, paced.shippedLine);
  add(lines[1], 28, 374 - fall(paced.ruleLine), GREEN, paced.ruleLine);
  add(lines[2], 28, 392 - fall(paced.practiceLine), AMBER_COLOR, paced.practiceLine);
  add('a marker', 54, 458, DIM);
  add('taken as the label, as shipped', 184, 458, DIM);
  add('taken by the rule', 444, 458, DIM);
  return out;
};
// Every rectangle the figure fills at a moment, in the order it fills them: [x, y, w, h, colour, alpha]. For each row,
// its strip as far as it has grown; the red from the first marker and the green from the last, as far as each has
// grown; a tick at each marker the strip has reached; the reading head on its way; and the line that strikes out a word
// that is not a label, as it falls. Then the key's tick and swatches.
const rectsAt = (replay, paced) => {
  const out = [[0, 0, 900, 486, BG_COLOR, 1]];
  const scale = 380 / paced.longest;
  paced.w.outputs.forEach((row, place) => {
    const state = paced.rows[place];
    if (state.grown <= 0) return;
    const y = rowAt(place);
    const end = 70 + row.length * scale;
    const grown = row.length * scale * easeOf(state.grown);
    out.push([70, y + 5, grown, 10, STRIP, 1]);
    if (state.took > 0) {
      const from = 70 + row.shipped.from * scale;
      out.push([from, y + 5, (end - from) * easeOf(state.took), 10, RED, 1]);
    }
    if (state.taken > 0) {
      const from = 70 + row.rule.from * scale;
      out.push([from, y + 5, (end - from) * easeOf(state.taken), 10, GREEN, 1]);
    }
    for (const place2 of row.markers) if (place2 * scale <= grown) out.push([70 + place2 * scale, y + 2, 2, 16, INK, 1]);
    if (state.scan > 0 && state.scan < 1) out.push([lerpOf(end, 70 + state.head * scale, easeOf(state.scan)), y - 1, 2, 22, INK, 1]);
    const checking = state.pieces && !(state.cleaned > 0 && state.cleaned < 1) && state.checked > 0 && state.checked < 1;
    if (checking && row.rule.label === null) {
      const strike = easeOf(clampOf(state.checked / 0.45));
      const gone = easeOf(clampOf((state.checked - 0.45) / 0.55));
      if (gone < 1) out.push([690, y + 10 + 8 * gone, CHARACTER * row.rule.cleaned.length * strike, 2, RED, 1 - gone]);
    }
  });
  out.push([36, 446, 2, 16, INK, 1], [158, 449, 18, 10, RED, 1], [418, 449, 18, 10, GREEN, 1]);
  return out;
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const drawnBox = (item) => {
  const size = fontSize(item.font);
  return { text: item.text, left: item.x, right: item.x + item.text.length * 0.6 * size, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text keeps on the canvas, no two texts touch, and no text touches a strip, a tick or a
// swatch. That holds where the figure rests, at the end of each step.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const where = `${what} at ${moment.toFixed(2)}`;
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    const solids = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    for (const box of boxes) if (!onCanvas(box)) assert.fail(`${where}: "${box.text}" on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${where}: "${one.text}" and "${other.text}" touch`); }));
    for (const box of boxes) for (const solid of solids) if (!clear(box, solid)) assert.fail(`${where}: "${box.text}" keeps clear of the rectangle at ${micro(solid.left)}, ${micro(solid.top)}`);
  }
};
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, name) => (name === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, name) ? state[name] : (...args) => { calls.push(`${String(name)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, name, value) => { state[name] = value; calls.push(`${String(name)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
// What drawScene wrote is what textsAt works out: each text, where it stands, in its colour, as solid, aligned and
// sized as the lesson writes it.
const textsMatch = (drawn, replay, paced, where) => {
  const got = drawn.texts.filter((item) => item.alpha > 0).map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]).sort(byTexts);
  const want = textsAt(replay, paced).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]).sort(byTexts);
  assert.deepEqual(got, want, `${where}: the texts`);
};
const textsHold = (replay, moment, paced) => textsMatch(drawnFor(replay, moment), replay, paced, `${replay.label} at ${moment.toFixed(2)}`);
const shapesMatch = (drawn, replay, paced, where) => {
  const got = drawn.rects.filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  const want = rectsAt(replay, paced).filter((rect) => rect[5] > 0).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  assert.deepEqual(got, want, `${where}: the rectangles`);
  assert.deepEqual([drawn.paths, drawn.strokes], [[], []], `${where}: no path and no outlined rectangle`);
};
const shapesHold = (replay, moment, paced) => shapesMatch(drawnFor(replay, moment), replay, paced, `${replay.label} at ${moment.toFixed(2)}`);
// The instants the sampled moments pass between, where a part of the picture changes: a strip whose red has just
// reached its end, with its text not yet on its way; a head that has just arrived, with nothing taken yet, and then the
// green grown, with the text after the marker not yet shown; an answer at the instant it turns to small letters; and a
// word exactly struck out, a label at the instant it turns green, and a reason at the instant it is about to appear.
// Each is the scene of the middle of its step with one output set there, drawn by the model and worked out here alike.
const EDGES = [['shipped', { took: 1, moved: 0 }, () => true], ['last', { scan: 1, taken: 0, read: 0 }, () => true], ['last', { scan: 1, taken: 1, read: 0 }, (row) => row.rule.from !== null],
  ['clean', { cleaned: 0.6 }, (row) => row.rule.from !== null], ['check', { checked: 0.45 }, (row) => row.rule.from !== null], ['check', { checked: 0.5 }, (row) => row.rule.from !== null],
  ['check', { checked: 0.55 }, (row) => row.rule.from !== null]];
const exactHolds = (replay) => {
  let edges = 0;
  for (const [kind, values, applies] of EDGES) {
    const beat = replay.timeline.beats.find((one) => one.kind === kind);
    const moment = beat.start + beat.duration / 2;
    replay.trace.outputs.forEach((row, place) => {
      if (!applies(row)) return;
      const scene = replay.at(moment);
      const paced = pacedOf(replay, moment);
      scene.rows = scene.rows.map((one, index) => (index === place ? { ...one, ...values } : one));
      paced.rows = paced.rows.map((one, index) => (index === place ? { ...one, ...values } : one));
      const drawn = motionRecorder(W, H);
      drawScene(drawn.ctx, scene);
      const where = `${replay.label}, ${row.ticket} set at ${JSON.stringify(values)} in the middle of the step ${kind}`;
      shapesMatch(drawn, replay, paced, where);
      textsMatch(drawn, replay, paced, where);
      edges += 1;
    });
  }
  return edges;
};

// The motion of the lesson's own tests, held for any input: each strip grows from its start at 160 characters a second,
// one output after another, with a tick once it has reached it; the red grows from the first marker, and only then
// does the text that shipped leave the end of the strip for its column; a reading head runs back to the last marker,
// and only then does the green grow and the text after the marker appear; what clean removes falls away and the answer
// closes up; a label turns green, and any other word is struck out and falls away before its reason appears; and the
// lines of totals drop into place. Each is seen on its way.
const motionHolds = (replay) => {
  const name = replay.label;
  const rows = replay.trace.outputs;
  const scale = 380 / Math.max(...rows.map((row) => row.length));
  const endAt = (place) => 70 + rows[place].length * scale;
  const moments = (kind) => momentsOf(replay.timeline, kind, 0.02);
  const inRow = (shot, place, color) => shot.rects.filter((rect) => rect.color === color && rect.h === 10 && near(rect.y, rowAt(place) + 5));
  const ruleOf = (shot, place) => shot.texts.filter((entry) => entry.x >= 690 - 1e-6 && entry.y >= rowAt(place) + 14 - 1e-6 && entry.y <= rowAt(place) + 22 + 1e-6);
  const started = rows.map(() => Infinity);
  const done = rows.map(() => Infinity);
  const sizes = rows.map(() => new Set());
  for (const t of moments('intro')) {
    const shot = drawnFor(replay, t);
    rows.forEach((row, place) => {
      const strips = inRow(shot, place, STRIP);
      const ticked = shot.rects.filter((rect) => rect.w === 2 && rect.h === 16 && near(rect.y, rowAt(place) + 2)).map((rect) => rect.x);
      if (!strips.length) { assert.equal(ticked.length, 0, `${name}, row ${place}: no tick before its strip`); return; }
      assert.equal(strips.length, 1, `${name}, row ${place}`);
      const [strip] = strips;
      assert.ok(near(strip.x, 70) && strip.w <= row.length * scale + 1e-6, `${name}, row ${place}: from the start, and never past the end of its text`);
      assert.deepEqual(ticked, row.markers.filter((one) => one * scale <= strip.w + 1e-9).map((one) => 70 + one * scale), `${name}, row ${place}: a tick at every marker the strip has reached, at ${t.toFixed(2)}`);
      started[place] = Math.min(started[place], t);
      if (near(strip.w, row.length * scale)) done[place] = Math.min(done[place], t);
      else sizes[place].add(strip.w.toFixed(1));
    });
  }
  rows.forEach((row, place) => {
    if (place > 0) assert.ok(started[place] > started[place - 1], `${name}: row ${place} starts after row ${place - 1}`);
    assert.ok(sizes[place].size >= 4, `${name}, row ${place}: seen growing, at ${sizes[place].size} lengths`);
    assert.ok(Math.abs(done[place] - started[place] - row.length / 160) < 0.03, `${name}, row ${place}: written out at 160 characters a second`);
  });
  const places = rows.map(() => new Set());
  for (const t of moments('shipped')) {
    const shot = drawnFor(replay, t);
    let arrived = 0;
    rows.forEach((row, place) => {
      const { from, text: took } = row.shipped;
      const red = inRow(shot, place, RED);
      const moving = shot.texts.filter((entry) => entry.text === took && entry.x > 70 && near(entry.y, rowAt(place) + 14));
      if (red.length) {
        assert.equal(red.length, 1, `${name}, row ${place}`);
        assert.ok(near(red[0].x, 70 + from * scale) && red[0].x + red[0].w <= endAt(place) + 1e-6, `${name}, row ${place}: red from the first marker, never past the end`);
        if (red[0].w < (row.length - from) * scale - 1e-6) assert.equal(moving.length, 0, `${name}, row ${place}: the text waits for the red to reach the end, at ${t.toFixed(2)}`);
      } else assert.equal(moving.length, 0, `${name}, row ${place}: no text before the red`);
      for (const entry of moving) {
        assert.ok(entry.x >= endAt(place) + 8 - 1e-6 && entry.x <= 466 + 1e-9, `${name}, row ${place}: between the end of its strip and its column`);
        places[place].add(entry.x.toFixed(1));
        if (near(entry.x, 466) && entry.alpha === 1) arrived += 1;
      }
    });
    if (shot.texts.some((entry) => entry.text.startsWith('as shipped, after the first marker'))) assert.equal(arrived, rows.length, `${name}: the line of what shipped waits for every label, at ${t.toFixed(2)}`);
  }
  places.forEach((seen, place) => assert.ok(seen.size >= 5, `${name}, row ${place}: the text that shipped is seen on its way, at ${seen.size} places`));
  const heads = rows.map(() => []);
  const greens = rows.map(() => new Set());
  const stopOf = (place) => 70 + (rows[place].markers.length ? rows[place].markers[rows[place].markers.length - 1] : 0) * scale;
  for (const t of moments('last')) {
    const shot = drawnFor(replay, t);
    rows.forEach((row, place) => {
      const head = shot.rects.filter((rect) => rect.w === 2 && rect.h === 22 && near(rect.y, rowAt(place) - 1));
      const green = inRow(shot, place, GREEN);
      const written = ruleOf(shot, place);
      if (head.length) {
        assert.equal(head.length, 1, `${name}, row ${place}`);
        assert.ok(head[0].x >= stopOf(place) - 1e-6 && head[0].x <= endAt(place) + 1e-6, `${name}, row ${place}: the head keeps between the last marker and the end`);
        assert.deepEqual([green.length, written.length], [0, 0], `${name}, row ${place}: nothing is taken while the head searches, at ${t.toFixed(2)}`);
        heads[place].push(head[0].x);
      }
      if (green.length) {
        assert.ok(row.rule.from !== null && head.length === 0, `${name}, row ${place}: green only once the head has found a marker`);
        assert.ok(near(green[0].x, 70 + row.rule.from * scale) && green[0].x + green[0].w <= endAt(place) + 1e-6, `${name}, row ${place}: from just after the last marker to the end`);
        if (green[0].w < endAt(place) - green[0].x - 1e-6) assert.equal(written.length, 0, `${name}, row ${place}: the text after the marker waits for the green`);
        else greens[place].add('full');
        greens[place].add(green[0].w.toFixed(1));
      }
      for (const entry of written) assert.equal(entry.text, row.rule.from === null ? `set aside: ${row.rule.reason}` : row.rule.after, `${name}, row ${place}`);
    });
  }
  heads.forEach((seen, place) => {
    assert.ok(new Set(seen.map((x) => x.toFixed(1))).size >= 4, `${name}, row ${place}: the head is seen on its way`);
    seen.forEach((x, index) => index === 0 || assert.ok(x <= seen[index - 1] + 1e-9, `${name}, row ${place}: the head only runs back`));
    assert.ok(seen[0] > endAt(place) - 6 && seen[seen.length - 1] < stopOf(place) + 6, `${name}, row ${place}: from the end to the marker, or to the start`);
  });
  greens.forEach((seen, place) => assert.ok(rows[place].rule.from === null ? seen.size === 0 : seen.size >= 4 && seen.has('full'), `${name}, row ${place}: green grows only where there is a marker`));
  const closing = rows.map(() => new Set());
  const falling = rows.map(() => new Set());
  const piecesFor = (place) => piecesOf(replay.data.outputs[place][1].slice(rows[place].rule.from));
  rows.forEach((row, place) => {
    if (row.rule.from === null) return;
    const { head, core, tail } = piecesFor(place);
    assert.deepEqual([head + core + tail, core.toLowerCase()], [row.rule.after, row.rule.cleaned], `${name}, row ${place}: the pieces are the text, and the answer is what clean returns`);
  });
  for (const t of moments('clean')) {
    const shot = drawnFor(replay, t);
    rows.forEach((row, place) => {
      const written = ruleOf(shot, place);
      if (row.rule.from === null) { assert.deepEqual(written.map((entry) => entry.text), ['set aside: no marker'], `${name}, row ${place}: without a marker there is nothing to clean`); return; }
      if (written.length === 1) { assert.ok([row.rule.after, row.rule.cleaned].includes(written[0].text) && near(written[0].x, 690), `${name}, row ${place} at ${t.toFixed(2)}`); return; }
      const { head, core, tail } = piecesFor(place);
      assert.equal(written.length, 3, `${name}, row ${place} at ${t.toFixed(2)}`);
      const [before, after, answer] = written;
      assert.deepEqual([before.text, after.text], [head, tail], `${name}, row ${place}`);
      assert.ok([core, core.toLowerCase()].includes(answer.text), `${name}, row ${place}: the answer`);
      assert.ok(near(before.x, 690) && near(before.y, after.y) && before.y >= rowAt(place) + 14 - 1e-9 && before.alpha <= 1, `${name}, row ${place}: what is removed falls from where it stood`);
      assert.ok(near(after.x, 690 + (head.length + core.length) * CHARACTER), `${name}, row ${place}: what follows the answer falls from its place`);
      assert.ok(near(answer.y, rowAt(place) + 14) && answer.x >= 690 - 1e-9 && answer.x <= 690 + head.length * CHARACTER + 1e-9, `${name}, row ${place}: the answer closes up along its line`);
      closing[place].add(answer.x.toFixed(2));
      falling[place].add(before.y.toFixed(2));
    });
  }
  rows.forEach((row, place) => row.rule.from === null || assert.ok(closing[place].size >= 4 && falling[place].size >= 4, `${name}, row ${place}: seen closing up and falling away`));
  const strikes = rows.map(() => new Set());
  const colors = rows.map(() => []);
  const reasonAt = rows.map(() => Infinity);
  const struckAt = rows.map(() => Infinity);
  for (const t of moments('check')) {
    const shot = drawnFor(replay, t);
    rows.forEach((row, place) => {
      const written = ruleOf(shot, place);
      const struck = shot.rects.filter((rect) => rect.color === RED && rect.h === 2 && rect.x >= 690 - 1e-6 && rect.y > rowAt(place) && rect.y < rowAt(place) + 21);
      if (row.rule.label !== null) {
        assert.equal(struck.length, 0, `${name}, row ${place}: a label is never struck out`);
        assert.equal(written.length, 1, `${name}, row ${place}`);
        assert.ok(written[0].text === row.rule.label && near(written[0].x, 690) && near(written[0].y, rowAt(place) + 14), `${name}, row ${place}: a label stays where it stands`);
        colors[place].push(written[0].color);
        return;
      }
      if (row.rule.from === null) { assert.deepEqual(written.map((entry) => entry.text), ['set aside: no marker'], `${name}, row ${place}`); return; }
      const word = written.find((entry) => entry.text === row.rule.cleaned);
      const reason = written.find((entry) => entry.text === `set aside: ${row.rule.reason}`);
      for (const line of struck) {
        assert.ok(word && near(line.x, 690) && near(line.y, word.y - 4) && line.w <= row.rule.cleaned.length * CHARACTER + 1e-9, `${name}, row ${place}: the line strikes through the word, and goes with it`);
        strikes[place].add(line.w.toFixed(1));
        if (near(line.w, row.rule.cleaned.length * CHARACTER)) struckAt[place] = Math.min(struckAt[place], t);
      }
      if (word && word.y > rowAt(place) + 14 + 1e-9) assert.ok(struckAt[place] <= t, `${name}, row ${place}: the word falls only once it is struck out`);
      if (reason && reason.alpha > 0) reasonAt[place] = Math.min(reasonAt[place], t);
      if (word && reason) assert.ok(word.alpha < 0.6 || reason.alpha < 0.6, `${name}, row ${place}: the word and its reason are never both clear at once`);
    });
  }
  rows.forEach((row, place) => {
    if (row.rule.label !== null) {
      const turned = colors[place].indexOf(GREEN);
      assert.ok(turned > 0 && colors[place].slice(0, turned).every((color) => color === INK) && colors[place].slice(turned).every((color) => color === GREEN), `${name}, row ${place}: white, then green for good`);
    } else if (row.rule.from !== null) {
      assert.ok(strikes[place].size >= 4 && struckAt[place] < reasonAt[place] && reasonAt[place] < Infinity, `${name}, row ${place}: struck out, then the reason`);
    }
  });
  for (const [kind, start, y] of [['shipped', 'as shipped, after the first marker', 356], ['totals', 'with the rule, after the last marker', 374], ['practice', 'practice: with a note', 392]]) {
    const heights = [];
    for (const t of moments(kind)) {
      const line = drawnFor(replay, t).texts.find((entry) => entry.text.startsWith(start));
      if (line) { assert.ok(near(line.x, 28) && line.y <= y + 1e-9 && line.y >= y - 8 - 1e-9, `${name}, ${kind}: it drops from just above its place`); heights.push(line.y); }
    }
    heights.forEach((height, index) => index === 0 || assert.ok(height >= heights[index - 1] - 1e-9, `${name}, ${kind}: only down`));
    assert.ok(new Set(heights.map((height) => height.toFixed(2))).size >= 5 && near(heights[heights.length - 1], y), `${name}, ${kind}: seen dropping, and at rest in its place`);
  }
};

const PUBLISHED = [
  "12 outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker Answer: stands: twice in 2 outputs, and nowhere in 1.",
  "As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: 11 different labels, and 5 examples with one of the 4.",
  "The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out.",
  "Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: Account. and ACCOUNT are both account.",
  "What is left counts only when it is one of the labels: 3 outputs are set aside, each with its reason, and never become a label.",
  "With the rule there are 9 examples with 4 different labels, where what shipped wrote 12 examples with 11.",
  "Practice variation: the teacher writes a note under its answer. Of 15 outputs, 9 are kept before the change, and 11 after it.",
];
const PUBLISHED_TEXTS = [
  ["twelve outputs of the teacher, and where each way finds the label",28,30,"#e9edf6"],
  ["id",28,62,"#9aa5bd"],
  ["the output, with its markers",70,62,"#9aa5bd"],
  ["as shipped",466,62,"#9aa5bd"],
  ["after the last marker",690,62,"#9aa5bd"],
  ["t01",28,92,"#9aa5bd"],
  ["refund",466,92,"#e9edf6"],
  ["refund",690,92,"#62d98a"],
  ["t02",28,113,"#9aa5bd"],
  ["shipping",466,113,"#e9edf6"],
  ["shipping",690,113,"#62d98a"],
  ["t03",28,134,"#9aa5bd"],
  ["and one label. The shoes are...",466,134,"#e2606c"],
  ["exchange",690,134,"#62d98a"],
  ["t04",28,155,"#9aa5bd"],
  ["Account.",466,155,"#e2606c"],
  ["account",690,155,"#62d98a"],
  ["t05",28,176,"#9aa5bd"],
  ["shipping? The tracking page ...",466,176,"#e2606c"],
  ["refund",690,176,"#62d98a"],
  ["t06",28,197,"#9aa5bd"],
  ["account",466,197,"#e9edf6"],
  ["account",690,197,"#62d98a"],
  ["t07",28,218,"#9aa5bd"],
  ["billing",466,218,"#e2606c"],
  ["set aside: not a label",690,218,"#9aa5bd"],
  ["t08",28,239,"#9aa5bd"],
  ["exchange",466,239,"#e9edf6"],
  ["exchange",690,239,"#62d98a"],
  ["t09",28,260,"#9aa5bd"],
  ["The parcel is late, and the ...",466,260,"#e2606c"],
  ["set aside: no marker",690,260,"#9aa5bd"],
  ["t10",28,281,"#9aa5bd"],
  ["refund or exchange",466,281,"#e2606c"],
  ["set aside: not a label",690,281,"#9aa5bd"],
  ["t11",28,302,"#9aa5bd"],
  ["ACCOUNT",466,302,"#e2606c"],
  ["account",690,302,"#62d98a"],
  ["t12",28,323,"#9aa5bd"],
  ["shipping",466,323,"#e9edf6"],
  ["shipping",690,323,"#62d98a"],
  ["as shipped, after the first marker: 12 examples with 11 different labels, and 5 with one of the 4",28,356,"#e2606c"],
  ["with the rule, after the last marker and checked: 9 examples with 4 different labels, and 3 set aside",28,374,"#62d98a"],
  ["practice: with a note under the answer in three more outputs, 9 of 15 are kept before the change and 11 after",28,392,"#f0b94b"],
  ["a marker",54,458,"#9aa5bd"],
  ["taken as the label, as shipped",184,458,"#9aa5bd"],
  ["taken by the rule",444,458,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'e8932d43ee9811afcd89354cfaeaca0f3e8a9c8b313cbbafd78f7fa9dcd44a68';
const FURTHER_CAPTIONS = [
  [
    "12 outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker Answer: stands: twice in 3 outputs, and nowhere in 2.",
    "As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: 10 different labels, and 3 examples with one of the 3.",
    "The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out.",
    "Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: Negative. and NEGATIVE are both negative.",
    "What is left counts only when it is one of the labels: 4 outputs are set aside, each with its reason, and never become a label.",
    "With the rule there are 8 examples with 3 different labels, where what shipped wrote 12 examples with 10.",
    "Practice variation: the teacher writes a note under its answer. Of 15 outputs, 8 are kept before the change, and 11 after it.",
  ],
  [
    "12 outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker Answer: stands: twice in 4 outputs, and nowhere in 2.",
    "As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: 12 different labels, and 2 examples with one of the 5.",
    "The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out.",
    "Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: Software. and SOFTWARE are both software.",
    "What is left counts only when it is one of the labels: 5 outputs are set aside, each with its reason, and never become a label.",
    "With the rule there are 7 examples with 5 different labels, where what shipped wrote 12 examples with 12.",
    "Practice variation: the teacher writes a note under its answer. Of 15 outputs, 7 are kept before the change, and 9 after it.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  traceHolds(lessonReplay.trace, data, "the lesson's outputs");
  for (const replay of further()) {
    assert.deepEqual(Object.keys(replay.data), INPUT, replay.label);
    assert.deepEqual(Object.keys(replay.data.practice), ['more'], replay.label);
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the one the Python suite derives`);
    traceHolds(replay.trace, replay.data, replay.label);
  }
  // For each, the tickets, the markers in each output, what the rule keeps or the reason it sets an output aside, and
  // the totals: the lesson's, the reviews' and the desk's.
  assert.deepEqual([lessonReplay, ...further()].map(({ data: input, trace: built }) => [input.labels, built.outputs.map((row) => row.ticket).join(' '), built.outputs.map((row) => row.markers.length),
    built.outputs.map((row) => row.rule.label ?? `(${row.rule.reason})`), built.shipped, built.rule, built.practice]), [
    [['account', 'exchange', 'refund', 'shipping'], 't01 t02 t03 t04 t05 t06 t07 t08 t09 t10 t11 t12', [1, 1, 2, 1, 2, 1, 1, 1, 0, 1, 1, 1],
      ['refund', 'shipping', 'exchange', 'account', 'refund', 'account', '(not a label)', 'exchange', '(no marker)', '(not a label)', 'account', 'shipping'],
      { examples: 12, different: 11, known: 5 }, { kept: 9, different: 4, rejected: 3 }, { outputs: 15, before: 9, after: 11, rejected: 4 }],
    [['negative', 'neutral', 'positive'], 'r01 r02 r03 r04 r05 r06 r07 r08 r09 r10 r11 r12', [1, 2, 1, 2, 1, 0, 1, 1, 1, 2, 0, 1],
      ['positive', 'negative', 'neutral', 'positive', 'negative', '(no marker)', 'positive', '(not a label)', 'negative', 'neutral', '(no marker)', '(not a label)'],
      { examples: 12, different: 10, known: 3 }, { kept: 8, different: 3, rejected: 4 }, { outputs: 15, before: 8, after: 11, rejected: 4 }],
    [['access', 'hardware', 'network', 'printer', 'software'], 'i01 i02 i03 i04 i05 i06 i07 i08 i09 i10 i11 i12', [1, 2, 2, 2, 1, 0, 1, 0, 2, 1, 1, 1],
      ['access', 'network', 'hardware', 'software', 'printer', '(no marker)', '(not a label)', '(no marker)', 'software', '(not a label)', 'software', '(not a label)'],
      { examples: 12, different: 12, known: 2 }, { kept: 7, different: 5, rejected: 5 }, { outputs: 15, before: 7, after: 9, rejected: 6 }],
  ]);
  // The text after the last marker of each, as the column of the rule writes it, and the two answers that clean changes:
  // a reviewer's mixed feelings, which are not a label, and a team the teacher made up, are set aside; the answer of the
  // user who wrote the marker in the subject line is the last one.
  const [reviews, desk] = further().map(({ trace: built }) => built.outputs.map((row) => row.rule.after));
  assert.deepEqual([reviews, desk], [
    ["' positive'", "' negative'", "' neutral'", "' positive'", "' Negative.'", null, "' positive'", "' mixed'", "' NEGATIVE'", "' neutral'", null, "' mixed'"],
    ["' access'", "' network'", "' hardware'", "' software'", "' printer'", null, "' email'", null, "' Software.'", "' access or hardware'", "' SOFTWARE'", "' unsure'"]]);
  assert.deepEqual(ALTERNATES.map(examplesAgain), [[{ ticket: 'r05', written: 'Negative.', cleaned: 'negative' }, { ticket: 'r09', written: 'NEGATIVE', cleaned: 'negative' }],
    [{ ticket: 'i09', written: 'Software.', cleaned: 'software' }, { ticket: 'i11', written: 'SOFTWARE', cleaned: 'software' }]]);
  // The practice of each brings three more outputs, each with a note under its answer, which the practice answer reads
  // past; of the desk's, one answer is not a team.
  for (const input of ALTERNATES) assert.deepEqual(input.practice.more.map(([, text]) => notedAgain(text)), [true, true, true]);
  assert.deepEqual(ALTERNATES.map((input) => collect([...input.outputs, ...input.practice.more], input.labels, MARKER, cleanFirstLine)[1].map(([ticket, reason]) => `${ticket} ${reason}`)), [
    ['r06 no marker', 'r08 not a label', 'r11 no marker', 'r12 not a label'], ['i06 no marker', 'i07 not a label', 'i08 no marker', 'i10 not a label', 'i12 not a label', 'i15 not a label']]);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, "every frame of the lesson's own figure, every 0.1 s");
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
});

test("each further input is another set of outputs than the lesson's, and its captions' claims hold", () => {
  const all = [lessonReplay, ...further()];
  for (const replay of all) claimsHold(replay.data, replay.label);
  // The labels, the different labels as shipped, the outputs kept with the rule and the outputs that hold the marker
  // twice: no two inputs share any of them.
  const features = all.map(({ data: input, trace: built }) => [input.labels.length, built.shipped.different, built.rule.kept, built.outputs.filter((row) => row.markers.length === 2).length]);
  assert.deepEqual(features, [[4, 11, 9, 2], [3, 10, 8, 3], [5, 12, 7, 4]]);
  for (let one = 0; one < all.length; one += 1) {
    for (let other = one + 1; other < all.length; other += 1) {
      [0, 1, 2, 3].forEach((which) => assert.notEqual(features[one][which], features[other][which], `each further input is another set of outputs than the lesson's: ${all[one].label}, ${all[other].label}, ${which}`));
    }
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${replay.label}: the captions, written from the outputs worked out here`);
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.duration]), BEATS.map((kind) => [kind, SECONDS[kind]]), replay.label);
    assert.deepEqual(replay.timeline.markers, lessonReplay.timeline.markers, replay.label);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}, ${beat.kind}: no dashes`);
    }
  }
});

test("each further input moves at the lesson's pace: every strip, head, text and line as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) sceneHolds(replay, t);
    for (const moment of stepEnds(replay)) sceneHolds(replay, moment);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, in its colour, size and alignment', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.02 s later, where a text that moves over 0.6 s has come a thirtieth of its way.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) textsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) textsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input: every strip, tick, head, strike and swatch is drawn where its part of the picture stands, and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.01, 0.03, 0.05 and 0.08 s later: a short strip grows in an eighth of a second, so each is seen
    // at several lengths as it comes in.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.01, t + 0.03, t + 0.05, t + 0.08]) shapesHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) shapesHold(replay, moment, pacedOf(replay, moment));
    // And each output set at the instants where a part of it changes.
    const rows = replay.trace.outputs;
    const marked = rows.filter((row) => row.rule.from !== null).length;
    assert.equal(exactHolds(replay), 2 * rows.length + 5 * marked, replay.label);
  }
});

test("each further input moves as the lesson's own outputs do: strips grow, what shipped is taken, heads run back, answers close up, words are struck out, and lines drop", () => {
  for (const replay of [lessonReplay, ...further()]) motionHolds(replay);
});

test('each further input ends on the picture its outputs give, and keeps every text on the canvas and apart where it rests', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = replay.at(replay.timeline.duration);
    const w = workedOut(replay.data);
    assert.equal(end.finished, true, replay.label);
    assert.deepEqual([end.listed, end.shippedRows, end.lastRows, end.cleanRows, end.checkRows, end.shippedLine, end.ruleLine, end.practiceLine], [12, 12, 12, 12, 12, 1, 1, 1], replay.label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    const scale = 380 / Math.max(...w.outputs.map((row) => row.length));
    // Each output, read back from what is drawn: its strip as long as its text, a tick at every marker, red from the
    // first marker and green from the last, and beside it what each way takes.
    w.outputs.forEach((row, place) => {
      const y = rowAt(place);
      const where = `${replay.label}: row ${place + 1}`;
      const spans = (color) => drawn.rects.filter((rect) => rect.color === color && rect.h === 10 && near(rect.y, y + 5)).map((rect) => [Math.round((rect.x - 70) / scale), Math.round((rect.x - 70 + rect.w) / scale)]);
      assert.deepEqual(spans(STRIP), [[0, row.length]], `${where}: the strip is as long as the text`);
      assert.deepEqual(drawn.rects.filter((rect) => rect.w === 2 && rect.h === 16 && near(rect.y, y + 2)).map((rect) => Math.round((rect.x - 70) / scale)), row.markers, `${where}: a tick at every marker`);
      assert.deepEqual(spans(RED), [[row.shipped.from, row.length]], `${where}: as shipped, from the first marker to the end, or all of it`);
      assert.deepEqual(spans(GREEN), row.rule.from === null ? [] : [[row.rule.from, row.length]], `${where}: the rule, from the last marker to the end`);
      const writtenAt = (x) => drawn.texts.filter((item) => near(item.x, x) && near(item.y, y + 14)).map((item) => [item.text, item.color, item.alpha]);
      assert.deepEqual([writtenAt(28), writtenAt(466), writtenAt(690)], [[[row.ticket, DIM, 1]], [[row.shipped.text, row.shipped.known ? INK : RED, 1]],
        [row.rule.label === null ? [`set aside: ${row.rule.reason}`, DIM, 1] : [row.rule.label, GREEN, 1]]], where);
    });
    const texts = drawn.texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color]);
    const written = (text, x, y, color) => assert.ok(texts.some(([one, atX, atY, ink]) => one === text && atX === micro(x) && atY === micro(y) && ink === color),
      `${replay.label}: "${text}" at ${micro(x)}, ${micro(y)} in ${color} in the finished picture`);
    written('as shipped', 466, 62, DIM);
    written('after the last marker', 690, 62, DIM);
    linesUnder(replay.data).forEach((line, k) => written(line, 28, [356, 374, 392][k], [RED, GREEN, AMBER_COLOR][k]));
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// outputs, the reviews' or the desk's with changes, a path and a value each (GONE takes the key away), or a whole
// input.
// Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "no practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "input"},
  {"name": "no marker in the input", "base": "lesson", "changes": [[["marker"], "@gone@"]], "key": "input"},
  {"name": "no labels in the input", "base": "lesson", "changes": [[["labels"], "@gone@"]], "key": "input"},
  {"name": "a key the figure does not know", "base": "lesson", "changes": [[["teacher"], "large"]], "key": "input"},
  {"name": "a fifth key named __proto__", "base": null, "input": {"marker": "Answer:", "labels": ["account", "exchange", "refund", "shipping"], "outputs": [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"]], "practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]}, ["__proto__"]: 1}, "key": "input"},
  {"name": "a list in place of the input", "base": null, "input": ["Answer:", ["account", "exchange", "refund", "shipping"], [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"]]], "key": "input"},
  {"name": "nothing in place of the input", "base": null, "input": null, "key": "input"},
  {"name": "the practice before the marker", "base": null, "input": {"practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]}, "outputs": [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"]], "labels": ["account", "exchange", "refund", "shipping"], "marker": "Answer:"}, "key": null},
  {"name": "the marker in small letters", "base": "lesson", "changes": [[["marker"], "answer:"]], "key": "marker"},
  {"name": "the marker without its colon", "base": "lesson", "changes": [[["marker"], "Answer"]], "key": "marker"},
  {"name": "the marker with a space after it", "base": "lesson", "changes": [[["marker"], "Answer: "]], "key": "marker"},
  {"name": "the marker as a number", "base": "lesson", "changes": [[["marker"], 7]], "key": "marker"},
  {"name": "the marker as nothing", "base": "lesson", "changes": [[["marker"], null]], "key": "marker"},
  {"name": "another marker", "base": "reviews", "changes": [[["marker"], "Label:"]], "key": "marker"},
  {"name": "one label", "base": "lesson", "changes": [[["labels"], ["account"]]], "key": "labels"},
  {"name": "no label", "base": "lesson", "changes": [[["labels"], []]], "key": "labels"},
  {"name": "the labels written as text", "base": "lesson", "changes": [[["labels"], "account exchange refund shipping"]], "key": "labels"},
  {"name": "the labels written as an object", "base": "lesson", "changes": [[["labels"], {"account": 1, "refund": 2}]], "key": "labels"},
  {"name": "two labels, the fewest", "base": "lesson", "changes": [[["labels"], ["refund", "shipping"]]], "key": null},
  {"name": "a label with a capital", "base": "lesson", "changes": [[["labels"], ["Account", "exchange", "refund", "shipping"]]], "key": "label"},
  {"name": "an empty label", "base": "lesson", "changes": [[["labels"], ["", "account", "exchange", "refund"]]], "key": "label"},
  {"name": "a label with a space", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "out of scope", "refund"]]], "key": "label"},
  {"name": "a label with a digit", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", "refund2"]]], "key": "label"},
  {"name": "a label with a hyphen", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "pre-order", "refund"]]], "key": "label"},
  {"name": "a label with an accent", "base": "lesson", "changes": [[["labels"], ["account", "caf\u00e9", "exchange", "refund"]]], "key": "label"},
  {"name": "a label as a number", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", 5]]], "key": "label"},
  {"name": "a label of 31 small letters", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz"]]], "key": null},
  {"name": "a label of 32 small letters", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz"]]], "key": "label"},
  {"name": "a label of one letter", "base": "lesson", "changes": [[["labels"], ["a", "account", "exchange", "refund", "shipping"]]], "key": null},
  {"name": "a label written as true", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", true]]], "key": "label"},
  {"name": "the labels out of order", "base": "lesson", "changes": [[["labels"], ["exchange", "account", "refund", "shipping"]]], "key": "order"},
  {"name": "the labels turned round", "base": "lesson", "changes": [[["labels"], ["shipping", "refund", "exchange", "account"]]], "key": "order"},
  {"name": "a label twice", "base": "lesson", "changes": [[["labels"], ["account", "account", "exchange", "refund", "shipping"]]], "key": "order"},
  {"name": "the reviews' labels out of order", "base": "reviews", "changes": [[["labels"], ["negative", "positive", "neutral"]]], "key": "order"},
  {"name": "eleven outputs", "base": "lesson", "changes": [[["outputs"], [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"]]]], "key": "outputs"},
  {"name": "thirteen outputs", "base": "lesson", "changes": [[["outputs"], [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"], ["t99", "The parcel is late again.\nAnswer: shipping"]]]], "key": "outputs"},
  {"name": "no output", "base": "lesson", "changes": [[["outputs"], []]], "key": "outputs"},
  {"name": "the outputs written as an object", "base": "lesson", "changes": [[["outputs"], {"t01": "The customer was charged twice and wants the second charge back.\nAnswer: refund", "t02": "The parcel has not arrived after nine days.\nAnswer: shipping", "t03": "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange", "t04": "The customer cannot log in after a password reset.\nAnswer: Account.", "t05": "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund", "t06": "The customer asks to change the email address on the profile.\nAnswer: account", "t07": "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing", "t08": "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange", "t09": "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund", "t10": "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange", "t11": "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT", "t12": "The order was sent to an old address.\nAnswer: shipping"}]], "key": "outputs"},
  {"name": "the outputs as nothing", "base": "lesson", "changes": [[["outputs"], null]], "key": "outputs"},
  {"name": "a practice with a key more", "base": "lesson", "changes": [[["practice", "notes"], 1]], "key": "practice"},
  {"name": "a practice without its more outputs", "base": "lesson", "changes": [[["practice", "more"], "@gone@"]], "key": "practice"},
  {"name": "the practice written as a list", "base": "lesson", "changes": [[["practice"], [[["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]]]], "key": "practice"},
  {"name": "the practice written as text", "base": "lesson", "changes": [[["practice"], "three more"]], "key": "practice"},
  {"name": "a practice with a key named __proto__", "base": null, "input": {"marker": "Answer:", "labels": ["account", "exchange", "refund", "shipping"], "outputs": [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"]], "practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]], ["__proto__"]: 1}}, "key": "practice"},
  {"name": "two more outputs", "base": "lesson", "changes": [[["practice", "more"], [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."]]]], "key": "more"},
  {"name": "four more outputs", "base": "lesson", "changes": [[["practice", "more"], [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"], ["t16", "The customer wants a gift card.\nAnswer: refund\n(sure)"]]]], "key": "more"},
  {"name": "the more outputs written as text", "base": "lesson", "changes": [[["practice", "more"], "t13 t14 t15"]], "key": "more"},
  {"name": "an output of three", "base": "lesson", "changes": [[["outputs", 0], ["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund", "high"]]], "key": "output"},
  {"name": "an output of one", "base": "lesson", "changes": [[["outputs", 0], ["t01"]]], "key": "output"},
  {"name": "an output with a number for its ticket", "base": "lesson", "changes": [[["outputs", 0, 0], 1]], "key": "output"},
  {"name": "an output whose text is nothing", "base": "lesson", "changes": [[["outputs", 0, 1], null]], "key": "output"},
  {"name": "an output written as an object", "base": "lesson", "changes": [[["outputs", 0], {"ticket": "t01", "output": "The customer was charged twice and wants the second charge back.\nAnswer: refund"}]], "key": "output"},
  {"name": "an output written as text", "base": "lesson", "changes": [[["outputs", 0], "t01 The customer was charged twice and wants the second charge back.\nAnswer: refund"]], "key": "output"},
  {"name": "a practice output with a number for its text", "base": "lesson", "changes": [[["practice", "more", 0, 1], 13]], "key": "output"},
  {"name": "a practice output with a number for its ticket", "base": "lesson", "changes": [[["practice", "more", 1, 0], 14]], "key": "output"},
  {"name": "a practice output of three", "base": "lesson", "changes": [[["practice", "more", 2], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n", "x"]]], "key": "output"},
  {"name": "a ticket of 6 characters", "base": "lesson", "changes": [[["outputs", 0, 0], "t00001"]], "key": null},
  {"name": "a ticket of 7 characters", "base": "lesson", "changes": [[["outputs", 0, 0], "t000001"]], "key": "ticket"},
  {"name": "a ticket of one character", "base": "lesson", "changes": [[["outputs", 0, 0], "a"]], "key": null},
  {"name": "an empty ticket", "base": "lesson", "changes": [[["outputs", 0, 0], ""]], "key": "ticket"},
  {"name": "a ticket with a hyphen", "base": "lesson", "changes": [[["outputs", 0, 0], "t-01"]], "key": "ticket"},
  {"name": "a ticket with a space", "base": "lesson", "changes": [[["outputs", 0, 0], "t 01"]], "key": "ticket"},
  {"name": "a ticket with an accent", "base": "lesson", "changes": [[["outputs", 0, 0], "\u00e901"]], "key": "ticket"},
  {"name": "a ticket with a line end after it", "base": "lesson", "changes": [[["outputs", 0, 0], "t01\n"]], "key": "ticket"},
  {"name": "a ticket of fullwidth digits", "base": "lesson", "changes": [[["outputs", 0, 0], "t\uff10\uff11"]], "key": "ticket"},
  {"name": "the last ticket of 7 characters", "base": "lesson", "changes": [[["outputs", 11, 0], "t000012"]], "key": "ticket"},
  {"name": "tickets of capitals and digits", "base": "lesson", "changes": [[["outputs", 0, 0], "A1"], [["outputs", 1, 0], "ZZ9999"]], "key": null},
  {"name": "a practice ticket of 7 characters, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 0], "t000013"]], "key": null},
  {"name": "an empty practice ticket, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 2, 0], ""]], "key": null},
  {"name": "two outputs with one ticket", "base": "lesson", "changes": [[["outputs", 1, 0], "t01"]], "key": "unique"},
  {"name": "the last two outputs with one ticket", "base": "lesson", "changes": [[["outputs", 11, 0], "t11"]], "key": "unique"},
  {"name": "a practice ticket that an output has, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 0], "t12"]], "key": null},
  {"name": "two tickets that differ in case only", "base": "lesson", "changes": [[["outputs", 1, 0], "T01"]], "key": null},
  {"name": "U+0009 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\t.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+000A in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\n.\nAnswer: shipping"]], "key": null},
  {"name": "U+000B in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u000b.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+000C in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\f.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+000D in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\r.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+001C in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u001c.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+001F in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u001f.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+0020 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address .\nAnswer: shipping"]], "key": null},
  {"name": "U+0021 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address!.\nAnswer: shipping"]], "key": null},
  {"name": "U+0022 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\".\nAnswer: shipping"]], "key": null},
  {"name": "U+0027 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address'.\nAnswer: shipping"]], "key": null},
  {"name": "U+005C in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\\.\nAnswer: shipping"]], "key": null},
  {"name": "U+007E in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address~.\nAnswer: shipping"]], "key": null},
  {"name": "U+007F in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u007f.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+0080 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u0080.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+0085 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u0085.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+00A0 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u00a0.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+00E9 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u00e9.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+2028 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u2028.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+3000 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u3000.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+FEFF in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\ufeff.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+FF01 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\uff01.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "a face in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\ud83d\ude00.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "a lone surrogate in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\ud800.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+00E9 and then U+0009 in the reasoning of the last output, the first of them named", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u00e9\t.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "a tab in a practice output", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer\twas charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"]], "key": "alphabet"},
  {"name": "a return at the end of a practice output", "base": "lesson", "changes": [[["practice", "more", 2, 1], "The customer asks how to pay by bank transfer.\nAnswer:\n\r"]], "key": "alphabet"},
  {"name": "an accent in a practice output", "base": "lesson", "changes": [[["practice", "more", 1, 1], "The trousers are too long, and the customer wants the sh\u00f6rter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."]], "key": "alphabet"},
  {"name": "a line end at the start of an output", "base": "lesson", "changes": [[["outputs", 0, 1], "\nThe customer was charged twice and wants the second charge back.\nAnswer: refund"]], "key": null},
  {"name": "an output of 20 characters", "base": "lesson", "changes": [[["outputs", 11, 1], "Old.\nAnswer:shipping"]], "key": null},
  {"name": "an output of 19 characters", "base": "lesson", "changes": [[["outputs", 11, 1], "Old\nAnswer:shipping"]], "key": "short"},
  {"name": "an output of 20 characters without a marker", "base": "lesson", "changes": [[["outputs", 8, 1], "Shipping or refund?x"]], "key": null},
  {"name": "an empty output", "base": "lesson", "changes": [[["outputs", 8, 1], ""]], "key": "short"},
  {"name": "an output of one character", "base": "lesson", "changes": [[["outputs", 8, 1], "x"]], "key": "short"},
  {"name": "a practice output of 7 characters, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 2, 1], "Answer:"]], "key": null},
  {"name": "an output of spaces alone", "base": "lesson", "changes": [[["outputs", 8, 1], "                        "]], "key": "blank"},
  {"name": "an output of spaces and line ends alone", "base": "lesson", "changes": [[["outputs", 8, 1], " \n \n \n \n \n \n \n \n \n \n \n \n"]], "key": "blank"},
  {"name": "an output of spaces and one full stop", "base": "lesson", "changes": [[["outputs", 8, 1], "                   ."]], "key": null},
  {"name": "the last output, of 339 characters, written out just in time", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was \nAnswer: shipping"]], "key": null},
  {"name": "the last output, of 340 characters, written out too late", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was s\nAnswer: shipping"]], "key": "written"},
  {"name": "the first output, of 656 characters, written out just in time", "base": "lesson", "changes": [[["outputs", 0, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an \nAnswer: refund"]], "key": null},
  {"name": "the first output, of 657 characters, written out too late", "base": "lesson", "changes": [[["outputs", 0, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an o\nAnswer: refund"]], "key": "written"},
  {"name": "an output with the marker three times", "base": "lesson", "changes": [[["outputs", 2, 1], "Answer: refund? I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"]], "key": "thrice"},
  {"name": "the last output with the marker three times", "base": "lesson", "changes": [[["outputs", 11, 1], "Answer: refund? Answer: exchange? The order was sent to an old address.\nAnswer: shipping"]], "key": "thrice"},
  {"name": "two markers side by side", "base": "lesson", "changes": [[["outputs", 2, 1], "The shoes are too small.\nAnswer:Answer: exchange"]], "key": "between"},
  {"name": "two markers with a space between", "base": "lesson", "changes": [[["outputs", 2, 1], "The shoes are too small.\nAnswer: Answer: exchange"]], "key": "between"},
  {"name": "two markers with a line end between", "base": "lesson", "changes": [[["outputs", 2, 1], "The shoes are too small.\nAnswer:\nAnswer: exchange"]], "key": "between"},
  {"name": "two markers with a letter between", "base": "lesson", "changes": [[["outputs", 2, 1], "The shoes are too small.\nAnswer: x Answer: exchange"]], "key": null},
  {"name": "the marker twice in one output only", "base": "lesson", "changes": [[["outputs", 4, 1], "shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"]], "key": "twice"},
  {"name": "the marker twice in no output", "base": "lesson", "changes": [[["outputs", 4, 1], "shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], [["outputs", 2, 1], "I must finish with a line that starts with the marker and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"]], "key": "twice"},
  {"name": "the marker twice in three outputs", "base": "lesson", "changes": [[["outputs", 0, 1], "Answer: billing? The customer was charged twice and wants the second charge back.\nAnswer: refund"]], "key": null},
  {"name": "the marker twice in the practice alone, which is not drawn", "base": "lesson", "changes": [[["outputs", 4, 1], "shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], [["outputs", 2, 1], "I must finish with a line that starts with the marker and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], [["practice", "more", 0, 1], "Answer: x The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], [["practice", "more", 1, 1], "Answer: y The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."]], "key": "twice"},
  {"name": "an apostrophe after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: 'shipping'"]], "key": "quote"},
  {"name": "an apostrophe before the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to the customer's old address.\nAnswer: shipping"]], "key": null},
  {"name": "an apostrophe between two markers", "base": "lesson", "changes": [[["outputs", 2, 1], "I must finish with a line that starts with Answer: and one label. The customer's shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"]], "key": null},
  {"name": "double quotes after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: \"shipping\""]], "key": null},
  {"name": "an apostrophe after the last marker of the practice, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)\nIt's sure."]], "key": null},
  {"name": "a text of 33 characters after the last marker", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange or shipping"]], "key": null},
  {"name": "a text of 34 characters after the last marker", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange or shippings"]], "key": "after"},
  {"name": "six line ends after the answer, each written as two", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange\n\n\n\n\n\n"]], "key": null},
  {"name": "six line ends after the answer, each written as two, and a space: one too many", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange \n\n\n\n\n\n"]], "key": "after"},
  {"name": "a backslash after the last marker, written as two, one too many", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange\\or shipping"]], "key": "after"},
  {"name": "a backslash after the last marker, written as two, within the width", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange\\or shippin"]], "key": "inside"},
  {"name": "a line end inside the answer", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: shipping\nsoon"]], "key": "inside"},
  {"name": "a backslash inside the answer", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: ship\\ping"]], "key": "inside"},
  {"name": "a note under the answer of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: shipping\n(confidence: high)"]], "key": "inside"},
  {"name": "a line end inside an answer of the practice, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one.\nsoon"]], "key": null},
  {"name": "line ends and full stops around the answer, which clean removes", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer:\n. shipping .\n"]], "key": "examples"},
  {"name": "a long text after the last marker of the practice, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high) and the customer is sure of it, twice over"]], "key": null},
  {"name": "nothing after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer:"]], "key": "answer"},
  {"name": "a full stop alone after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: ."]], "key": "answer"},
  {"name": "spaces and line ends alone after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: \n \n"]], "key": "answer"},
  {"name": "a question mark alone after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: ?"]], "key": null},
  {"name": "the last output, without a marker, of 297 characters, read back just in time", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and  This could be shipping."]], "key": null},
  {"name": "the last output, without a marker, of 298 characters, read back too late", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and t This could be shipping."]], "key": "found"},
  {"name": "the tenth output, without a marker, of 385 characters, read back just in time", "base": "lesson", "changes": [[["outputs", 9, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and t This could be refund or exchange."]], "key": null},
  {"name": "the tenth output, without a marker, of 386 characters, read back too late", "base": "lesson", "changes": [[["outputs", 9, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and th This could be refund or exchange."]], "key": "found"},
  {"name": "one label for every output as shipped", "base": null, "input": {"marker": "Answer:", "labels": ["account", "exchange", "refund", "shipping"], "outputs": [["t01", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t02", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t03", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t04", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t05", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t06", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t07", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t08", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t09", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t10", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t11", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t12", "The customer thinks about it.\nAnswer: so Answer: Refund."]], "practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]}}, "key": "shipped"},
  {"name": "two labels as shipped, the fewest", "base": null, "input": {"marker": "Answer:", "labels": ["account", "exchange", "refund", "shipping"], "outputs": [["t01", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t02", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t03", "The parcel came in the wrong color.\nAnswer: exchange"], ["t04", "The parcel came in the wrong color.\nAnswer: exchange"], ["t05", "The parcel came in the wrong color.\nAnswer: exchange"], ["t06", "The parcel came in the wrong color.\nAnswer: exchange"], ["t07", "The parcel came in the wrong color.\nAnswer: exchange"], ["t08", "The parcel came in the wrong color.\nAnswer: exchange"], ["t09", "The parcel came in the wrong color.\nAnswer: exchange"], ["t10", "The parcel came in the wrong color.\nAnswer: exchange"], ["t11", "exchange            "], ["t12", "exchange            "]], "practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]}}, "key": null},
  {"name": "one output as shipped with one of the labels", "base": "lesson", "changes": [[["outputs", 0, 1], "Answer: billing? The customer was charged twice and wants the second charge back.\nAnswer: refund"], [["outputs", 1, 1], "Answer: refund? The parcel has not arrived after nine days.\nAnswer: shipping"], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"], [["outputs", 7, 1], "Answer: refund? The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"]], "key": "known"},
  {"name": "no output as shipped with one of the labels", "base": "lesson", "changes": [[["outputs", 0, 1], "Answer: billing? The customer was charged twice and wants the second charge back.\nAnswer: refund"], [["outputs", 1, 1], "Answer: refund? The parcel has not arrived after nine days.\nAnswer: shipping"], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"], [["outputs", 7, 1], "Answer: refund? The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], [["outputs", 11, 1], "Answer: refund? The order was sent to an old address.\nAnswer: shipping"]], "key": null},
  {"name": "two outputs as shipped with one of the labels", "base": "lesson", "changes": [[["outputs", 0, 1], "Answer: billing? The customer was charged twice and wants the second charge back.\nAnswer: refund"], [["outputs", 1, 1], "Answer: refund? The parcel has not arrived after nine days.\nAnswer: shipping"], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"]], "key": null},
  {"name": "one output kept", "base": "lesson", "changes": [[["labels"], ["billing", "zebra"]], [["outputs", 6, 1], "Answer: refund? The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"]], "key": "kept"},
  {"name": "no output kept", "base": "lesson", "changes": [[["labels"], ["yes", "zebra"]]], "key": "kept"},
  {"name": "two outputs kept, the fewest", "base": "lesson", "changes": [[["labels"], ["billing", "exchange"]], [["outputs", 7, 1], "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: refund"], [["outputs", 6, 1], "Answer: account? The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"]], "key": null},
  {"name": "every output kept with one label", "base": "lesson", "changes": [[["labels"], ["account", "zebra"]], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"]], "key": "different"},
  {"name": "two different labels kept, the fewest", "base": "lesson", "changes": [[["labels"], ["account", "shipping"]], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"], [["outputs", 1, 1], "Answer: refund? The parcel has not arrived after nine days.\nAnswer: shipping"], [["outputs", 11, 1], "Answer: refund? The order was sent to an old address.\nAnswer: shipping"]], "key": null},
  {"name": "one output set aside", "base": "lesson", "changes": [[["labels"], ["account", "billing", "exchange", "refund", "shipping"]], [["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund"]], "key": "aside"},
  {"name": "no output set aside", "base": "lesson", "changes": [[["labels"], ["account", "billing", "exchange", "refund", "shipping"]], [["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund"], [["outputs", 8, 1], "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund\nAnswer: refund"]], "key": "aside"},
  {"name": "two outputs set aside, the fewest", "base": "lesson", "changes": [[["labels"], ["account", "billing", "exchange", "refund", "shipping"]]], "key": null},
  {"name": "no answer that clean changes", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: account"], [["outputs", 10, 1], "The customer wants to close the account and to have all data deleted.\nAnswer: account"]], "key": "examples"},
  {"name": "one answer that clean changes", "base": "lesson", "changes": [[["outputs", 10, 1], "The customer wants to close the account and to have all data deleted.\nAnswer: account"]], "key": "examples"},
  {"name": "three answers that clean changes", "base": "lesson", "changes": [[["outputs", 5, 1], "The customer asks to change the email address on the profile.\nAnswer: Account"]], "key": "examples"},
  {"name": "a full stop after an answer, which clean removes", "base": "lesson", "changes": [[["outputs", 0, 1], "The customer was charged twice and wants the second charge back.\nAnswer: refund."]], "key": "examples"},
  {"name": "the two answers a full stop and small letters", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: account."]], "key": null},
  {"name": "a line end after an answer, which the caption need not name", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: shipping\n"]], "key": null},
  {"name": "spaces around an answer, which the caption need not name", "base": "lesson", "changes": [[["outputs", 0, 1], "The customer was charged twice and wants the second charge back.\nAnswer:   refund  "]], "key": null},
  {"name": "a full stop before an answer, which clean removes", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: . Account."]], "key": null},
  {"name": "a full stop on the line above an answer, which the practice answer would not read, in one of two outputs kept", "base": "lesson", "changes": [[["labels"], ["billing", "exchange"]], [["outputs", 7, 1], "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: refund"], [["outputs", 6, 1], "Answer: account? The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], [["outputs", 2, 1], "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: .\nexchange"]], "key": "examples"},
  {"name": "an answer on two lines that clean changes", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: .\nAccount"]], "key": "line"},
  {"name": "an answer with a note under it that clean changes", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: Account.\nsure"]], "key": "inside"},
  {"name": "two answers that become two labels", "base": "lesson", "changes": [[["outputs", 10, 1], "The customer wants to close the account and to have all data deleted.\nAnswer: SHIPPING"]], "key": "same"},
  {"name": "two answers that become one word that is not a label", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: Billing."], [["outputs", 10, 1], "The customer wants to close the account and to have all data deleted.\nAnswer: BILLING"]], "key": null},
  {"name": "the desk's two answers in small letters", "base": "desk", "changes": [[["outputs", 8, 1], "Answer: access, as it reads at first. But the account works, and it is the app that fails to start after the update.\nAnswer: software"], [["outputs", 10, 1], "The spreadsheet program asks for a license key again after the update.\nAnswer: software"]], "key": "examples"},
  {"name": "no note under an answer in the practice", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund"], [["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange"]], "key": "note"},
  {"name": "a note under the last answer of the practice alone", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund"], [["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange"], [["practice", "more", 2, 1], "The customer asks how to pay by bank transfer.\nAnswer:\nrefund\n(sure)"]], "key": null},
  {"name": "a line under an empty answer in the practice, which is the answer", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund"], [["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange"], [["practice", "more", 2, 1], "The customer asks how to pay by bank transfer.\nAnswer:\n\nbank transfer"]], "key": "note"},
  {"name": "a note without a marker in the practice", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund"], [["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange"], [["practice", "more", 2, 1], "The customer asks how to pay by bank transfer.\n(confidence: high)"]], "key": "note"},
  {"name": "the reviews without a note", "base": "reviews", "changes": [[["practice", "more", 0, 1], "The reviewer says the pan heats evenly and cleans easily.\nAnswer: positive"], [["practice", "more", 1, 1], "The reviewer found the manual hard to follow, but the drill works.\nAnswer:\nneutral"], [["practice", "more", 2, 1], "The parcel was late, and the reviewer gives the seller one star.\nAnswer: Negative."]], "key": "note"},
  {"name": "what shipped of 31 characters, written whole", "base": "lesson", "changes": [[["outputs", 8, 1], "The parcel is late by ten days."]], "key": null},
  {"name": "what shipped on two lines, of 32 characters once joined, cut", "base": "lesson", "changes": [[["outputs", 8, 1], "The parcel is late.\nNo answer."]], "key": null},
  {"name": "the reviews with a third mixed answer", "base": "reviews", "changes": [[["outputs", 2, 1], "The lamp arrived on time and does what it says, nothing more.\nAnswer: mixed"]], "key": null},
  {"name": "the desk with a third answer in capitals", "base": "desk", "changes": [[["outputs", 9, 1], "The badge reader at the side door does not open for the new staff.\nAnswer: ACCESS or hardware"]], "key": "examples"},
];
const BASES = { lesson: data, reviews: ALTERNATES[0], desk: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)];
    else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "no practice": "the input holds exactly a marker, labels, outputs and practice",
  "no marker in the input": "the input holds exactly a marker, labels, outputs and practice",
  "no labels in the input": "the input holds exactly a marker, labels, outputs and practice",
  "a key the figure does not know": "the input holds exactly a marker, labels, outputs and practice",
  "a fifth key named __proto__": "the input holds exactly a marker, labels, outputs and practice",
  "a list in place of the input": "the input holds exactly a marker, labels, outputs and practice",
  "nothing in place of the input": "the input holds exactly a marker, labels, outputs and practice",
  "the marker in small letters": "the marker is \"answer:\": exactly \"Answer:\", as the functions of solution.py look for it",
  "the marker without its colon": "the marker is \"Answer\": exactly \"Answer:\", as the functions of solution.py look for it",
  "the marker with a space after it": "the marker is \"Answer: \": exactly \"Answer:\", as the functions of solution.py look for it",
  "the marker as a number": "the marker is 7: exactly \"Answer:\", as the functions of solution.py look for it",
  "the marker as nothing": "the marker is null: exactly \"Answer:\", as the functions of solution.py look for it",
  "another marker": "the marker is \"Label:\": exactly \"Answer:\", as the functions of solution.py look for it",
  "one label": "the labels are a list of 1: a list of two at least, as the captions count the examples with one of the labels, and the different labels, among several",
  "no label": "the labels are a list of 0: a list of two at least, as the captions count the examples with one of the labels, and the different labels, among several",
  "the labels written as text": "the labels are \"account exchange refund shipping\": a list of two at least, as the captions count the examples with one of the labels, and the different labels, among several",
  "the labels written as an object": "the labels are {\"account\":1,\"refund\":2}: a list of two at least, as the captions count the examples with one of the labels, and the different labels, among several",
  "a label with a capital": "label 1 is \"Account\": 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas",
  "an empty label": "label 1 is \"\": 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas",
  "a label with a space": "label 3 is \"out of scope\": 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas",
  "a label with a digit": "label 4 is \"refund2\": 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas",
  "a label with a hyphen": "label 3 is \"pre-order\": 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas",
  "a label with an accent": "label 2 is \"caf\u00e9\": 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas",
  "a label as a number": "label 4 is 5: 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas",
  "a label of 32 small letters": "label 4 is \"zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz\": 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas",
  "a label written as true": "label 4 is true: 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas",
  "the labels out of order": "the labels are exchange, account, refund and shipping: in alphabetical order and each once, as the lesson holds them in a set and the trace lists them sorted",
  "the labels turned round": "the labels are shipping, refund, exchange and account: in alphabetical order and each once, as the lesson holds them in a set and the trace lists them sorted",
  "a label twice": "the labels are account, account, exchange, refund and shipping: in alphabetical order and each once, as the lesson holds them in a set and the trace lists them sorted",
  "the reviews' labels out of order": "the labels are negative, positive and neutral: in alphabetical order and each once, as the lesson holds them in a set and the trace lists them sorted",
  "eleven outputs": "the outputs are a list of 11: a list of 12, as the title counts twelve outputs",
  "thirteen outputs": "the outputs are a list of 13: a list of 12, as the title counts twelve outputs",
  "no output": "the outputs are a list of 0: a list of 12, as the title counts twelve outputs",
  "the outputs written as an object": "the outputs are {\"t01\":\"The customer was charged twice and wants the second charge back.\\nAnswer: refund\",\"t02\":\"The parcel has not arrived after nine days.\\nAnswer: shipping\",\"t03\":\"I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\\nAnswer: exchange\",\"t04\":\"The customer cannot log in after a password reset.\\nAnswer: Account.\",\"t05\":\"Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\\nAnswer: refund\",\"t06\":\"The customer asks to change the email address on the profile.\\nAnswer: account\",\"t07\":\"The customer asks where the invoice can be downloaded. None of the labels fits well.\\nAnswer: billing\",\"t08\":\"The jacket arrived in the wrong color, and the customer wants the right one.\\nAnswer: exchange\",\"t09\":\"The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund\",\"t10\":\"The blender was sent back. The customer would take the money or another blender.\\nAnswer: refund or exchange\",\"t11\":\"The customer wants to close the account and to have all data deleted.\\nAnswer: ACCOUNT\",\"t12\":\"The order was sent to an old address.\\nAnswer: shipping\"}: a list of 12, as the title counts twelve outputs",
  "the outputs as nothing": "the outputs are null: a list of 12, as the title counts twelve outputs",
  "a practice with a key more": "the practice is {\"more\":[[\"t13\",\"The customer was charged for a plan that had been cancelled.\\nAnswer: refund\\n(confidence: high)\"],[\"t14\",\"The trousers are too long, and the customer wants the shorter cut.\\nAnswer:\\nexchange\\n\\nI am fairly sure about this one.\"],[\"t15\",\"The customer asks how to pay by bank transfer.\\nAnswer:\\n\"]],\"notes\":1}: exactly more outputs",
  "a practice without its more outputs": "the practice is {}: exactly more outputs",
  "the practice written as a list": "the practice is [[[\"t13\",\"The customer was charged for a plan that had been cancelled.\\nAnswer: refund\\n(confidence: high)\"],[\"t14\",\"The trousers are too long, and the customer wants the shorter cut.\\nAnswer:\\nexchange\\n\\nI am fairly sure about this one.\"],[\"t15\",\"The customer asks how to pay by bank transfer.\\nAnswer:\\n\"]]]: exactly more outputs",
  "the practice written as text": "the practice is \"three more\": exactly more outputs",
  "a practice with a key named __proto__": "the practice is {\"more\":[[\"t13\",\"The customer was charged for a plan that had been cancelled.\\nAnswer: refund\\n(confidence: high)\"],[\"t14\",\"The trousers are too long, and the customer wants the shorter cut.\\nAnswer:\\nexchange\\n\\nI am fairly sure about this one.\"],[\"t15\",\"The customer asks how to pay by bank transfer.\\nAnswer:\\n\"]],\"__proto__\":1}: exactly more outputs",
  "two more outputs": "the practice's more outputs are a list of 2: a list of 3, as the line of the practice says three more outputs",
  "four more outputs": "the practice's more outputs are a list of 4: a list of 3, as the line of the practice says three more outputs",
  "the more outputs written as text": "the practice's more outputs are \"t13 t14 t15\": a list of 3, as the line of the practice says three more outputs",
  "an output of three": "output 1 is [\"t01\",\"The customer was charged twice and wants the second charge back.\\nAnswer: refund\",\"high\"]: a ticket and a text, two texts",
  "an output of one": "output 1 is [\"t01\"]: a ticket and a text, two texts",
  "an output with a number for its ticket": "output 1 is [1,\"The customer was charged twice and wants the second charge back.\\nAnswer: refund\"]: a ticket and a text, two texts",
  "an output whose text is nothing": "output 1 is [\"t01\",null]: a ticket and a text, two texts",
  "an output written as an object": "output 1 is {\"ticket\":\"t01\",\"output\":\"The customer was charged twice and wants the second charge back.\\nAnswer: refund\"}: a ticket and a text, two texts",
  "an output written as text": "output 1 is \"t01 The customer was charged twice and wants the second charge back.\\nAnswer: refund\": a ticket and a text, two texts",
  "a practice output with a number for its text": "the practice's output 1 is [\"t13\",13]: a ticket and a text, two texts",
  "a practice output with a number for its ticket": "the practice's output 2 is [14,\"The trousers are too long, and the customer wants the shorter cut.\\nAnswer:\\nexchange\\n\\nI am fairly sure about this one.\"]: a ticket and a text, two texts",
  "a practice output of three": "the practice's output 3 is [\"t15\",\"The customer asks how to pay by bank transfer.\\nAnswer:\\n\",\"x\"]: a ticket and a text, two texts",
  "a ticket of 7 characters": "output 1 has the ticket \"t000001\": 1 to 6 plain letters or digits, as a ticket is written from 28 px in characters of 6.3 px and ends at least 2 px before the strips at 70 px",
  "an empty ticket": "output 1 has the ticket \"\": 1 to 6 plain letters or digits, as a ticket is written from 28 px in characters of 6.3 px and ends at least 2 px before the strips at 70 px",
  "a ticket with a hyphen": "output 1 has the ticket \"t-01\": 1 to 6 plain letters or digits, as a ticket is written from 28 px in characters of 6.3 px and ends at least 2 px before the strips at 70 px",
  "a ticket with a space": "output 1 has the ticket \"t 01\": 1 to 6 plain letters or digits, as a ticket is written from 28 px in characters of 6.3 px and ends at least 2 px before the strips at 70 px",
  "a ticket with an accent": "output 1 has the ticket \"\u00e901\": 1 to 6 plain letters or digits, as a ticket is written from 28 px in characters of 6.3 px and ends at least 2 px before the strips at 70 px",
  "a ticket with a line end after it": "output 1 has the ticket \"t01\\n\": 1 to 6 plain letters or digits, as a ticket is written from 28 px in characters of 6.3 px and ends at least 2 px before the strips at 70 px",
  "a ticket of fullwidth digits": "output 1 has the ticket \"t\uff10\uff11\": 1 to 6 plain letters or digits, as a ticket is written from 28 px in characters of 6.3 px and ends at least 2 px before the strips at 70 px",
  "the last ticket of 7 characters": "output 12 has the ticket \"t000012\": 1 to 6 plain letters or digits, as a ticket is written from 28 px in characters of 6.3 px and ends at least 2 px before the strips at 70 px",
  "two outputs with one ticket": "outputs 1 and 2 both have the ticket t01: a ticket for each output, as each row is told by its ticket, and its label and its reason are found by it",
  "the last two outputs with one ticket": "outputs 11 and 12 both have the ticket t11: a ticket for each output, as each row is told by its ticket, and its label and its reason are found by it",
  "U+0009 in the reasoning of the last output": "the text of t12 holds U+0009: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+000B in the reasoning of the last output": "the text of t12 holds U+000B: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+000C in the reasoning of the last output": "the text of t12 holds U+000C: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+000D in the reasoning of the last output": "the text of t12 holds U+000D: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+001C in the reasoning of the last output": "the text of t12 holds U+001C: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+001F in the reasoning of the last output": "the text of t12 holds U+001F: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+007F in the reasoning of the last output": "the text of t12 holds U+007F: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+0080 in the reasoning of the last output": "the text of t12 holds U+0080: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+0085 in the reasoning of the last output": "the text of t12 holds U+0085: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+00A0 in the reasoning of the last output": "the text of t12 holds U+00A0: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+00E9 in the reasoning of the last output": "the text of t12 holds U+00E9: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+2028 in the reasoning of the last output": "the text of t12 holds U+2028: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+3000 in the reasoning of the last output": "the text of t12 holds U+3000: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+FEFF in the reasoning of the last output": "the text of t12 holds U+FEFF: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+FF01 in the reasoning of the last output": "the text of t12 holds U+FF01: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "a face in the reasoning of the last output": "the text of t12 holds U+1F600: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "a lone surrogate in the reasoning of the last output": "the text of t12 holds U+D800: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "U+00E9 and then U+0009 in the reasoning of the last output, the first of them named": "the text of t12 holds U+00E9: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "a tab in a practice output": "the text of the practice's output 1 holds U+0009: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "a return at the end of a practice output": "the text of the practice's output 3 holds U+000D: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "an accent in a practice output": "the text of the practice's output 2 holds U+00F6: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6.3 px",
  "an output of 19 characters": "the text of t12 is 19 characters: 20 at least, as its strip grows at 160 characters a second for an eighth of a second at least, and is seen growing",
  "an empty output": "the text of t09 is 0 characters: 20 at least, as its strip grows at 160 characters a second for an eighth of a second at least, and is seen growing",
  "an output of one character": "the text of t09 is 1 character: 20 at least, as its strip grows at 160 characters a second for an eighth of a second at least, and is seen growing",
  "an output of spaces alone": "the text of t09 is white space alone: a character at least that is not, as what shipped takes an output without a marker whole, and its column writes it",
  "an output of spaces and line ends alone": "the text of t09 is white space alone: a character at least that is not, as what shipped takes an output without a marker whole, and its column writes it",
  "the last output, of 340 characters, written out too late": "the strip of t12, 340 characters, is written out 4.405 s into the first step, which lasts 4.4 s: each strip grows at 160 characters a second, one output 0.18 s after another, and is written out before the step ends",
  "the first output, of 657 characters, written out too late": "the strip of t01, 657 characters, is written out 4.406 s into the first step, which lasts 4.4 s: each strip grows at 160 characters a second, one output 0.18 s after another, and is written out before the step ends",
  "an output with the marker three times": "t03 holds the marker 3 times: twice at most, as the caption of the first step counts the outputs that hold it twice",
  "the last output with the marker three times": "t12 holds the marker 3 times: twice at most, as the caption of the first step counts the outputs that hold it twice",
  "two markers side by side": "the two markers of t03 have nothing but white space between them: a piece of the reasoning, as the caption of the third step says the piece between the two is left out",
  "two markers with a space between": "the two markers of t03 have nothing but white space between them: a piece of the reasoning, as the caption of the third step says the piece between the two is left out",
  "two markers with a line end between": "the two markers of t03 have nothing but white space between them: a piece of the reasoning, as the caption of the third step says the piece between the two is left out",
  "the marker twice in one output only": "the marker stands twice in 1 output: in two at least, as the caption of the first step counts them in the plural, and that of the third tells what is left out between the two",
  "the marker twice in no output": "the marker stands twice in 0 outputs: in two at least, as the caption of the first step counts them in the plural, and that of the third tells what is left out between the two",
  "the marker twice in the practice alone, which is not drawn": "the marker stands twice in 0 outputs: in two at least, as the caption of the first step counts them in the plural, and that of the third tells what is left out between the two",
  "an apostrophe after the last marker": "the text after the last marker of t12 holds an apostrophe: none, as Python writes a text that holds one between double quotes, and the column of the rule writes it between single ones",
  "a text of 34 characters after the last marker": "the text after the last marker of t10 is written ' refund or exchange or shippings', 34 characters: at most 33, as it is written from 690 px in characters of 6.3 px and ends at least 2 px before the edge of the canvas at 900 px",
  "six line ends after the answer, each written as two, and a space: one too many": "the text after the last marker of t10 is written ' refund or exchange \\n\\n\\n\\n\\n\\n', 34 characters: at most 33, as it is written from 690 px in characters of 6.3 px and ends at least 2 px before the edge of the canvas at 900 px",
  "a backslash after the last marker, written as two, one too many": "the text after the last marker of t10 is written ' refund or exchange\\\\or shipping', 34 characters: at most 33, as it is written from 690 px in characters of 6.3 px and ends at least 2 px before the edge of the canvas at 900 px",
  "a backslash after the last marker, written as two, within the width": "the answer of t10 holds a backslash inside it: neither, as the column of the rule writes each as two signs until the answer is cleaned, and then as clean gives it back",
  "a line end inside the answer": "the answer of t12 holds a line end inside it: neither, as the column of the rule writes each as two signs until the answer is cleaned, and then as clean gives it back",
  "a backslash inside the answer": "the answer of t12 holds a backslash inside it: neither, as the column of the rule writes each as two signs until the answer is cleaned, and then as clean gives it back",
  "a note under the answer of the last output": "the answer of t12 holds a line end inside it: neither, as the column of the rule writes each as two signs until the answer is cleaned, and then as clean gives it back",
  "line ends and full stops around the answer, which clean removes": "the answers that clean changes beyond the spaces and line ends around them are those of t04, t11 and t12: exactly two, as the caption of the fourth step names two",
  "nothing after the last marker": "the answer of t12 is empty once cleaned: a character at least, as the check strikes out an answer that is not a label",
  "a full stop alone after the last marker": "the answer of t12 is empty once cleaned: a character at least, as the check strikes out an answer that is not a label",
  "spaces and line ends alone after the last marker": "the answer of t12 is empty once cleaned: a character at least, as the check strikes out an answer that is not a label",
  "the last output, without a marker, of 298 characters, read back too late": "the reading head of t12 runs back 298 characters, and what the rule finds is shown 4.405 s into the third step, which lasts 4.4 s: each head runs back at 220 characters a second, one output 0.2 s after another, and is done before the step ends",
  "the tenth output, without a marker, of 386 characters, read back too late": "the reading head of t10 runs back 386 characters, and what the rule finds is shown 4.405 s into the third step, which lasts 4.4 s: each head runs back at 220 characters a second, one output 0.2 s after another, and is done before the step ends",
  "one label for every output as shipped": "as shipped the twelve outputs give 1 label: two different at least, as the captions count them in the plural",
  "one output as shipped with one of the labels": "as shipped 1 output gives one of the labels: none or two at least, as the caption of the second step counts those examples in the plural",
  "one output kept": "with the rule 1 output is kept: two at least, as the captions count the examples in the plural",
  "no output kept": "with the rule 0 outputs are kept: two at least, as the captions count the examples in the plural",
  "every output kept with one label": "with the rule the outputs kept have 1 label: two different at least, as the captions count them in the plural",
  "one output set aside": "with the rule 1 output is set aside: two at least, as the caption of the fifth step counts them in the plural",
  "no output set aside": "with the rule 0 outputs are set aside: two at least, as the caption of the fifth step counts them in the plural",
  "no answer that clean changes": "the answers that clean changes beyond the spaces and line ends around them are none: exactly two, as the caption of the fourth step names two",
  "one answer that clean changes": "the answers that clean changes beyond the spaces and line ends around them are those of t04: exactly two, as the caption of the fourth step names two",
  "three answers that clean changes": "the answers that clean changes beyond the spaces and line ends around them are those of t04, t06 and t11: exactly two, as the caption of the fourth step names two",
  "a full stop after an answer, which clean removes": "the answers that clean changes beyond the spaces and line ends around them are those of t01, t04 and t11: exactly two, as the caption of the fourth step names two",
  "a full stop on the line above an answer, which the practice answer would not read, in one of two outputs kept": "the answers that clean changes beyond the spaces and line ends around them are those of t03, t04 and t11: exactly two, as the caption of the fourth step names two",
  "an answer on two lines that clean changes": "the answer of t04, which clean changes, is written on 2 lines: on one, as the caption of the fourth step names it",
  "an answer with a note under it that clean changes": "the answer of t04 holds a line end inside it: neither, as the column of the rule writes each as two signs until the answer is cleaned, and then as clean gives it back",
  "two answers that become two labels": "the answers of t04 and t11, which clean changes, become \"account\" and \"shipping\": one answer, as the caption of the fourth step says both become it",
  "the desk's two answers in small letters": "the answers that clean changes beyond the spaces and line ends around them are none: exactly two, as the caption of the fourth step names two",
  "no note under an answer in the practice": "no output of the practice holds a note under its answer: one at least, as the line and the caption of the practice say the teacher writes a note under its answer",
  "a line under an empty answer in the practice, which is the answer": "no output of the practice holds a note under its answer: one at least, as the line and the caption of the practice say the teacher writes a note under its answer",
  "a note without a marker in the practice": "no output of the practice holds a note under its answer: one at least, as the line and the caption of the practice say the teacher writes a note under its answer",
  "the reviews without a note": "no output of the practice holds a note under its answer: one at least, as the line and the caption of the practice say the teacher writes a note under its answer",
  "the desk with a third answer in capitals": "the answers that clean changes beyond the spaces and line ends around them are those of i09, i10 and i11: exactly two, as the caption of the fourth step names two",
};
// The limit each reason names: the key of the limit, and the pattern of its reason.
const LIMIT_KEYS = [
  ['input', /^the input holds exactly a marker, labels, outputs and practice$/],
  ['marker', /^the marker is .*: exactly "Answer:", as the functions of solution\.py look for it$/s],
  ['labels', /^the labels are .*: a list of two at least, as the captions count the examples with one of the labels, and the different labels, among several$/s],
  ['label', /^label [0-9]+ is .*: 1 to 31 small letters, which clean can give back, and which the column of the rule writes between the quotes of its text before the edge of the canvas$/s],
  ['order', /^the labels are [a-z, ]+: in alphabetical order and each once, as the lesson holds them in a set and the trace lists them sorted$/],
  ['outputs', /^the outputs are .*: a list of 12, as the title counts twelve outputs$/s],
  ['practice', /^the practice is .*: exactly more outputs$/s],
  ['more', /^the practice's more outputs are .*: a list of 3, as the line of the practice says three more outputs$/s],
  ['output', /^(output [0-9]+|the practice's output [0-9]+) is .*: a ticket and a text, two texts$/s],
  ['ticket', /^output [0-9]+ has the ticket .*: 1 to 6 plain letters or digits, as a ticket is written from 28 px in characters of 6\.3 px and ends at least 2 px before the strips at 70 px$/s],
  ['unique', /^outputs [0-9]+ and [0-9]+ both have the ticket [A-Za-z0-9]{1,6}: a ticket for each output, as each row is told by its ticket, and its label and its reason are found by it$/],
  ['alphabet', /^the text of ([A-Za-z0-9]{1,6}|the practice's output [0-9]+) holds U\+[0-9A-F]{4,6}: each character printable ASCII or a line end, which JavaScript strips, splits, lowers and writes as Python does, in characters of 6\.3 px$/],
  ['short', /^the text of [A-Za-z0-9]{1,6} is [0-9]+ characters?: 20 at least, as its strip grows at 160 characters a second for an eighth of a second at least, and is seen growing$/],
  ['blank', /^the text of [A-Za-z0-9]{1,6} is white space alone: a character at least that is not, as what shipped takes an output without a marker whole, and its column writes it$/],
  ['written', /^the strip of [A-Za-z0-9]{1,6}, [0-9]+ characters, is written out [0-9]+\.[0-9]{3} s into the first step, which lasts 4\.4 s: each strip grows at 160 characters a second, one output 0\.18 s after another, and is written out before the step ends$/],
  ['thrice', /^[A-Za-z0-9]{1,6} holds the marker [0-9]+ times: twice at most, as the caption of the first step counts the outputs that hold it twice$/],
  ['between', /^the two markers of [A-Za-z0-9]{1,6} have nothing but white space between them: a piece of the reasoning, as the caption of the third step says the piece between the two is left out$/],
  ['twice', /^the marker stands twice in [01] outputs?: in two at least, as the caption of the first step counts them in the plural, and that of the third tells what is left out between the two$/],
  ['quote', /^the text after the last marker of [A-Za-z0-9]{1,6} holds an apostrophe: none, as Python writes a text that holds one between double quotes, and the column of the rule writes it between single ones$/],
  ['after', /^the text after the last marker of [A-Za-z0-9]{1,6} is written '[\x20-\x7e]*', [0-9]+ characters: at most 33, as it is written from 690 px in characters of 6\.3 px and ends at least 2 px before the edge of the canvas at 900 px$/],
  ['answer', /^the answer of [A-Za-z0-9]{1,6} is empty once cleaned: a character at least, as the check strikes out an answer that is not a label$/],
  ['inside', /^the answer of [A-Za-z0-9]{1,6} holds (a line end|a backslash) inside it: neither, as the column of the rule writes each as two signs until the answer is cleaned, and then as clean gives it back$/],
  ['found', /^the reading head of [A-Za-z0-9]{1,6} runs back [0-9]+ characters, and what the rule finds is shown [0-9]+\.[0-9]{3} s into the third step, which lasts 4\.4 s: each head runs back at 220 characters a second, one output 0\.2 s after another, and is done before the step ends$/],
  ['shipped', /^as shipped the twelve outputs give 1 label: two different at least, as the captions count them in the plural$/],
  ['known', /^as shipped 1 output gives one of the labels: none or two at least, as the caption of the second step counts those examples in the plural$/],
  ['kept', /^with the rule ([01]) outputs? (is|are) kept: two at least, as the captions count the examples in the plural$/],
  ['different', /^with the rule the outputs kept have 1 label: two different at least, as the captions count them in the plural$/],
  ['aside', /^with the rule ([01]) outputs? (is|are) set aside: two at least, as the caption of the fifth step counts them in the plural$/],
  ['examples', /^the answers that clean changes beyond the spaces and line ends around them are (none|those of [A-Za-z0-9, ]+): exactly two, as the caption of the fourth step names two$/],
  ['line', /^the answer of [A-Za-z0-9]{1,6}, which clean changes, is written on [0-9]+ lines: on one, as the caption of the fourth step names it$/],
  ['same', /^the answers of [A-Za-z0-9]{1,6} and [A-Za-z0-9]{1,6}, which clean changes, become ".*" and ".*": one answer, as the caption of the fourth step says both become it$/s],
  ['note', /^no output of the practice holds a note under its answer: one at least, as the line and the caption of the practice say the teacher writes a note under its answer$/],
];
const keyOf = (message) => {
  const keys = LIMIT_KEYS.filter(([, pattern]) => pattern.test(message)).map(([name]) => name);
  assert.equal(keys.length, 1, `one limit names "${message}"`);
  return keys[0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual(LIMIT_KEYS.map(([name]) => name), ['input', 'marker', 'labels', 'label', 'order', 'outputs', 'practice', 'more', 'output', 'ticket', 'unique', 'alphabet', 'short',
    'blank', 'written', 'thrice', 'between', 'twice', 'quote', 'after', 'answer', 'inside', 'found', 'shipped', 'known', 'kept', 'different', 'aside', 'examples', 'line', 'same', 'note']);
  assert.equal(PREFIX, 'these outputs cannot be drawn truthfully: ');
  assert.deepEqual([INPUT, MODEL_MARKER, COUNT, MORE, ID, RULE, LABEL, SHORTEST], [['marker', 'labels', 'outputs', 'practice'], 'Answer:', 12, 3, 6, 33, 31, 20]);
  // The characters an output may hold are printable ASCII and the line end, every one of them.
  const differ = [];
  for (let point = 0; point < 0x110000; point += 1) {
    const char = String.fromCodePoint(point);
    if (ALPHABET.test(char) !== printable(char)) differ.push(point);
  }
  assert.deepEqual(differ, [], 'the alphabet is printable ASCII and the line end');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [186, 186]);
  const refusals = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const input = inputOf(entry);
    if (entry.key === null) {
      assert.ok(drawable(input), `${entry.name}: every condition holds`);
      const replay = replayOf(input, null, entry.name);
      traceHolds(replay.trace, input, entry.name);
      claimsHold(input, entry.name);
      assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), entry.name);
      drawn.push(replay);
      continue;
    }
    assert.ok(!drawable(input), `${entry.name}: a condition fails`);
    let message = null;
    assert.throws(() => buildTrace(input), (error) => {
      message = error.message;
      return error instanceof RangeError && error.message.startsWith(PREFIX);
    }, `${entry.name}: refused`);
    const reason = message.slice(PREFIX.length);
    assert.equal(keyOf(reason), entry.key, `${entry.name}: refused at ${entry.key}`);
    refusals[entry.name] = reason;
  }
  assert.deepEqual(refusals, REFUSALS);
  assert.equal(drawn.length, 53, 'Fifty-three inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refusals).map(keyOf)), new Set(LIMIT_KEYS.map(([name]) => name)), 'every limit refuses an input first');
  for (const replay of drawn) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paced = sceneHolds(replay, t);
      textsHold(replay, t, paced);
      shapesHold(replay, t, paced);
    }
    exactHolds(replay);
    motionHolds(replay);
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
  // Where the two languages part, the limits keep the outputs to what both do alike: Python writes a text that holds an
  // apostrophe between double quotes; its strip takes a file separator and a no-break space for white space, where the
  // model strips only the space, the tab, the line end, the return and the vertical tab and the form feed; and its
  // splitlines ends a line at a return, where the model splits at line ends alone. Each is refused, and an apostrophe in
  // the reasoning, which the column of the rule never writes, is drawn.
  assert.deepEqual([shown("a'b"), labelShipped('refund\x1c', MARKER), labelShipped('refund\xa0', MARKER), cleanFirstLine(' refund\rsure')], ["'a'b'", 'refund\x1c', 'refund\xa0', 'refund\rsure']);
  const byName = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, entry]));
  for (const [name, found] of [['an apostrophe after the last marker', 'quote'], ['U+0027 in the reasoning of the last output', null], ['U+001C in the reasoning of the last output', 'alphabet'],
    ['U+00A0 in the reasoning of the last output', 'alphabet'], ['U+000D in the reasoning of the last output', 'alphabet'], ['a return at the end of a practice output', 'alphabet'],
    ['a lone surrogate in the reasoning of the last output', 'alphabet'], ['a fifth key named __proto__', 'input'], ['a backslash inside the answer', 'inside'],
    ['a line end inside the answer', 'inside']]) {
    assert.equal(byName[name].key, found, name);
  }
  // A ticket of 6 characters of 6.3 px from 28 px ends at 65.8, at least 2 px before the strips at 70, and one of 7 at
  // 72.1. A text of 33 characters from 690 px ends at 897.9, at least 2 px before the edge of the canvas at 900, and one
  // of 34 at 904.2. A strip of 339 characters, the twelfth, is written out 4.39875 s into the first step, which lasts
  // 4.4 s, and one of 340 at 4.405; the first, of 656, at 4.4, and of 657 at 4.40625. The twelfth head without a marker
  // runs back 297 characters, and the tenth 385, and what each finds is shown 4.4 s into the third step, which lasts 4.4
  // s; one more character, 4.404545 s.
  assert.deepEqual([[28, 6], [28, 7], [690, 33], [690, 34]].map(([from, length]) => micro(from + CHARACTER * length)), [65.8, 72.1, 897.9, 904.2]);
  assert.deepEqual([[11, 339], [11, 340], [0, 656], [0, 657]].map(([place, length]) => micro(writtenOutAt(place, length))), [4.39875, 4.405, 4.4, 4.40625]);
  assert.deepEqual([[11, 297], [11, 298], [9, 385], [9, 386]].map(([place, length]) => micro(foundAt(place, length, 0, false))), [4.4, 4.404545, 4.4, 4.404545]);
});

// The sweep of the count tests, the same in both suites: the lesson's outputs with each of the first 384 characters
// after the last answer, and after the reasoning of t09, which holds no marker; with 25 tickets for the first output;
// each of the three sets of outputs turned round by 0 to 11 rows; each with two neighbouring outputs swapped; the
// lesson's practice with its first output the text of each of the lesson's twelve with a note under it; the last answer
// with 0 to 24 spaces after it; the last output after 0 to 16 sentences more of reasoning; and the last output without
// its marker, from 290 to 300 characters long.
const sweepInput = (base, change) => { const input = structuredClone(base); change(input); return input; };
const SWEEP_POINTS = Array.from({ length: 0x180 }, (unused, at) => at);
const SWEEP_TICKETS = ['', 't', 't0', 't01', 't001', 't0001', 't00001', 't000001', 'T01', 't-1', 't_1', 't.1', 't 1', 't01 ', '\u00e91', 't\u0660\u0661', 't\uff10\uff11',
  '12345', '123456', '1234567', 'abcdef', 'abcdefg', 't02', 't12', 't99'];
const SWEEP_SETS = [["the lesson's outputs", data], ['the reviews', ALTERNATES[0]], ['the desk', ALTERNATES[1]]];
const SWEEP_HEX = (point) => point.toString(16).toUpperCase().padStart(4, '0');
const SWEEP_LAST = data.outputs[11][1];
const SWEEP_REASON = 'The label is clear. ';
const SWEEP_UNMARKED = 'The order was sent to an old address. '.repeat(8);
const SWEEP = [];
for (const point of SWEEP_POINTS) {
  SWEEP.push(['appended', `the lesson's outputs with U+${SWEEP_HEX(point)} after the last answer`, sweepInput(data, (input) => { input.outputs[11][1] = `${SWEEP_LAST}${String.fromCodePoint(point)}`; })]);
}
for (const point of SWEEP_POINTS) {
  SWEEP.push(['unmarked', `the lesson's outputs with U+${SWEEP_HEX(point)} after the reasoning of t09`, sweepInput(data, (input) => { input.outputs[8][1] = `${data.outputs[8][1]}${String.fromCodePoint(point)}`; })]);
}
for (const ticket of SWEEP_TICKETS) {
  SWEEP.push(['ticket', `the lesson's outputs with the ticket ${JSON.stringify(ticket)} for the first`, sweepInput(data, (input) => { input.outputs[0][0] = ticket; })]);
}
for (const [label, base] of SWEEP_SETS) {
  for (let turn = 0; turn < 12; turn += 1) {
    SWEEP.push(['turned', `${label} turned round by ${turn} rows`, sweepInput(base, (input) => { input.outputs = [...input.outputs.slice(turn), ...input.outputs.slice(0, turn)]; })]);
  }
}
for (const [label, base] of SWEEP_SETS) {
  for (let place = 0; place < 11; place += 1) {
    SWEEP.push(['swapped', `${label} with outputs ${place + 1} and ${place + 2} swapped`, sweepInput(base, (input) => { [input.outputs[place], input.outputs[place + 1]] = [input.outputs[place + 1], input.outputs[place]]; })]);
  }
}
for (let place = 0; place < 12; place += 1) {
  SWEEP.push(['practice', `the lesson's practice with its first output the text of ${data.outputs[place][0]} with a note under it`, sweepInput(data, (input) => { input.practice.more[0][1] = `${data.outputs[place][1]}\n(sure)`; })]);
}
for (let spaces = 0; spaces <= 24; spaces += 1) {
  SWEEP.push(['padded', `the last answer with ${spaces} spaces after it`, sweepInput(data, (input) => { input.outputs[11][1] = `${SWEEP_LAST}${' '.repeat(spaces)}`; })]);
}
for (let more = 0; more <= 16; more += 1) {
  SWEEP.push(['longer', `the last output after ${more} sentences more of reasoning`, sweepInput(data, (input) => { input.outputs[11][1] = `${SWEEP_REASON.repeat(more)}${SWEEP_LAST}`; })]);
}
for (let length = 290; length <= 300; length += 1) {
  SWEEP.push(['searched', `the last output without its marker, ${length} characters long`, sweepInput(data, (input) => { input.outputs[11][1] = SWEEP_UNMARKED.slice(0, length); })]);
}
test('the further inputs: every set of outputs the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['appended', 'unmarked', 'ticket', 'turned', 'swapped', 'practice', 'padded', 'longer', 'searched'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  let fastest = 0;
  let longest = 0;
  for (const [kind, what, input] of SWEEP) {
    swept[kind] += 1;
    if (!drawable(input)) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      continue;
    }
    allowed[kind] += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    for (const line of linesUnder(input)) longest = Math.max(longest, line.length);
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, {"appended": 384, "unmarked": 384, "ticket": 25, "turned": 36, "swapped": 33, "practice": 12, "padded": 25, "longer": 17, "searched": 11});
  assert.deepEqual(allowed, {"appended": 67, "unmarked": 96, "ticket": 11, "turned": 36, "swapped": 33, "practice": 12, "padded": 23, "longer": 15, "searched": 8}, 'the counts allowed');
  assert.equal(longest, 109, 'the longest line at the bottom in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
