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
