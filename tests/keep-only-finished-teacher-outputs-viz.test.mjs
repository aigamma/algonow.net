// The lesson animation must replay the real verdicts: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, problem, split, byReason, meanWords, toSendAgain, W, H } from '../scenarios/keep-only-finished-teacher-outputs/visuals/finishedOutputsModel.js';
import { DROP, CLOSE_IN, SLIDE, COLOR, LEFT, REASON_X, BAR_X, BAR_W, TAIL_X, SHIPPED_X, VERDICT_X, WHY_X, ROW_Y, ROW_STEP, CHIP_H, WORDS_X, WORD_PX, rowY, reasonArrival } from '../scenarios/keep-only-finished-teacher-outputs/visuals/finishedOutputsModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/keep-only-finished-teacher-outputs/python/fixtures/outputs.json');
const expected = read('../scenarios/keep-only-finished-teacher-outputs/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const said = (text, finish = 'stop') => problem({ finish, text });
const TAILS = ['efund one charge"}', 'he status page was', 'end a reset link"}', 'he March invoice"}', 'cted invoice and a', ': "a new admin can', ''];

// Whether a text that begins a JSON object also ends it, found by a scan of brackets and quotes and not by parsing.
function closed(text) {
  const stripped = text.trim();
  if (!stripped.startsWith('{')) return false;
  const stack = [];
  let inString = false;
  let escaped = false;
  for (let position = 0; position < stripped.length; position += 1) {
    const char = stripped[position];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === '{' || char === '[') stack.push(char);
    else if (char === '}' || char === ']') {
      if (!stack.length) return false;
      stack.pop();
      if (!stack.length && position !== stripped.length - 1) return false;
    }
  }
  return !stack.length && !inString;
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(data.outputs.map(problem), [null, 'length', null, null, 'length', 'broken', 'filtered']);
  for (const output of data.outputs) assert.equal(problem(output) === null, output.finish === 'stop' && closed(output.text), output.id);
  // Every way of cutting a finished answer short is caught, and the scan agrees with the parser.
  let cuts = 0;
  for (const output of data.outputs.filter((entry) => problem(entry) === null)) {
    for (let length = 0; length < output.text.length; length += 1) {
      assert.equal(said(output.text.slice(0, length)), 'broken');
      assert.equal(closed(output.text.slice(0, length)), false);
      cuts += 1;
    }
  }
  assert.equal(cuts, 276);
  assert.deepEqual(['{}', '{"a": 1}\n', ' {"a": {"b": [1, 2]}} ', '{"a": "}"}'].map((text) => said(text)), [null, null, null, null]);
  assert.deepEqual(['', 'Here it is: {"a": 1}', "{'a': 1}", '[1, 2]', '12', '"text"', 'null', 'true'].map((text) => said(text)), Array(8).fill('broken'));
  assert.deepEqual([said('{}', 'length'), said('{}', 'error'), said('{}', '')], ['length', 'error', ''], 'an output the teacher did not finish is dropped whatever its text');
  const [kept, dropped] = split(data.outputs);
  assert.deepEqual([kept.map((output) => output.id), dropped], [['t1', 't3', 't4'], [['t2', 'length'], ['t5', 'length'], ['t6', 'broken'], ['t7', 'filtered']]]);
  assert.deepEqual(byReason(dropped), [['length', 2], ['broken', 1], ['filtered', 1]]);
  assert.deepEqual([meanWords(kept), meanWords(data.outputs.filter((output) => output.finish === 'length'))], [45, 196]);
  assert.throws(() => meanWords([]), /there are no outputs to take a mean of/);
  assert.deepEqual([toSendAgain(data.outputs), toSendAgain([]), toSendAgain([{ id: 'a', finish: 'error', text: '{}' }, { id: 'e', finish: 'stop', text: '12' }])], [['t2', 't5', 't6'], [], ['e']]);
  assert.equal(data.outputs.length, 7, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'reason', 'text', 'kept', 'bias', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['7 outputs of the teacher', 'The limit was 32 tokens, and 2 outputs ran into it',
    'As shipped, every output became a training target. Look at how the texts end: 4 of the 7 are not finished answers',
    'Only stop means that the teacher was done. 2 outputs ran into the limit, and 1 was stopped by a filter',
    't6 says stop, and its text breaks off: it is not a complete JSON object',
    '3 of 7 outputs are kept, and the other 4 are counted by what was wrong with them',
    'The tickets of the outputs that were cut off have 196 words on average, and those of the kept outputs 45',
    't2, t5, and t6 go to the teacher again, the ones that were cut off with a higher limit. t7 would be stopped by the filter again']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/keep-only-finished-teacher-outputs/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['t2  length        32  he status page was    dropped: cut off at the limit of 32 tokens', 't6  stop          12  : "a new admin can    dropped: the text is not a complete JSON object',
    'as shipped, all 7 outputs were training targets, and 4 of them were not finished answers', 'kept: 3 of 7', 'dropped: 2, cut off at the limit of 32 tokens',
    'the tickets of the kept outputs have 45 words on average, those of the outputs that were cut off have 196']) assert.ok(output.includes(printed), printed);
  const practice = fs.readFileSync(new URL('../scenarios/keep-only-finished-teacher-outputs/python/fixtures/expected-practice-output.txt', import.meta.url), 'utf8');
  for (const printed of ['send to the teacher again: t2 t5 t6', 'dropped for good: t7']) assert.ok(practice.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('what shipped is shown first, the reasons are checked before the texts, and the counts wait for every verdict', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    at.rows.forEach((row) => {
      if (row.bar > 0 || row.tailShown > 0) assert.equal(row.shown, 1, `a row is there before its bar and its text at ${t.toFixed(2)}`);
      if (row.target > 0) assert.ok(row.tailShown > 0, `the end of a text is shown with its label at ${t.toFixed(2)}`);
      if (row.verdict > 0) assert.equal(row.target, 1, `what shipped comes before the verdict at ${t.toFixed(2)}`);
      if (row.again > 0) assert.ok(row.verdict === 1 && row.again <= 1 && trace.again.includes(row.id));
    });
    const byReasonRows = at.rows.filter((row) => !row.stopped);
    const byTextRows = at.rows.filter((row) => row.stopped);
    if (byTextRows.some((row) => row.verdict > 0)) assert.ok(byReasonRows.every((row) => row.verdict === 1), `the texts are checked after the reasons at ${t.toFixed(2)}`);
    for (const group of [byReasonRows, byTextRows]) {
      for (let index = 1; index < group.length; index += 1) assert.ok(group[index - 1].verdict >= group[index].verdict, `the verdicts go down the rows at ${t.toFixed(2)}`);
    }
    if (at.shippedLine > 0) assert.ok(at.rows.every((row) => row.target === 1));
    if (at.counts.alpha > 0) assert.ok(at.rows.every((row) => row.verdict === 1), `the counts wait for every verdict at ${t.toFixed(2)}`);
    if (at.bias.alpha > 0) assert.equal(at.counts.alpha, 1);
    if (at.bias.grown[1] > 0) assert.equal(at.bias.grown[0], 1, 'one bar after the other');
    if (at.practice.alpha > 0) assert.ok(at.rows.filter((row) => trace.again.includes(row.id)).every((row) => row.again === 1));
  }
  const afterReasons = scene(beatOf('reason').start + beatOf('reason').duration - 0.01);
  assert.deepEqual(afterReasons.rows.filter((row) => row.verdict === 1).map((row) => row.id), ['t2', 't5', 't7'], 'the first check drops what did not end with stop');
  assert.ok(afterReasons.rows.filter((row) => row.stopped).every((row) => row.verdict === 0));
});

test('the final scene holds the seven rows with what each text ends with, the verdicts, the counts, and both bars', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.rows.map((row) => [row.id, row.finish, row.tokens, row.tail, row.problem, row.again]), [
    ['t1', 'stop', 22, TAILS[0], null, 0], ['t2', 'length', 32, TAILS[1], 'length', 1], ['t3', 'stop', 23, TAILS[2], null, 0], ['t4', 'stop', 25, TAILS[3], null, 0],
    ['t5', 'length', 32, TAILS[4], 'length', 1], ['t6', 'stop', 12, TAILS[5], 'broken', 1], ['t7', 'filtered', 0, TAILS[6], 'filtered', 0]]);
  end.rows.forEach((row, index) => {
    assert.deepEqual([row.shown, row.bar, row.tailShown, row.target, row.verdict], [1, 1, 1, 1, 1]);
    assert.equal(typeof row.tail, 'string', 'the end of a text is a text, and not the measure of how far it has appeared');
    assert.equal(row.tail, data.outputs[index].text.slice(-18));
    assert.equal(row.tokens === end.limit, row.finish === 'length', 'a bar reaches the limit exactly when the output ran into it');
  });
  assert.deepEqual(end.counts, { kept: 3, total: 7, reasons: [{ problem: 'length', why: 'cut off at the limit of 32 tokens', count: 2 },
    { problem: 'broken', why: 'the text is not a complete JSON object', count: 1 }, { problem: 'filtered', why: 'stopped by a filter', count: 1 }], alpha: 1 });
  assert.equal(end.counts.kept + end.counts.reasons.reduce((total, entry) => total + entry.count, 0), end.counts.total);
  assert.deepEqual(end.bias, { kept: 45, cut: 196, alpha: 1, grown: [1, 1] });
  assert.deepEqual(end.practice, { again: ['t2', 't5', 't6'], forGood: ['t7'], alpha: 1 });
  assert.deepEqual([end.limit, end.limitShown, end.shippedLine], [32, 1, 1]);
});

test('every sampled moment is consistent: seven rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 7);
    const values = [...at.rows.flatMap((row) => [row.shown, row.bar, row.tailShown, row.target, row.verdict, row.again]), at.limitShown, at.shippedLine, at.counts.alpha, at.bias.alpha, ...at.bias.grown, at.practice.alpha];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).rows.every((row) => row.shown === 0 && row.verdict === 0));
});

test('drawScene writes the end of every text, and runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const written = [];
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); if (key === 'fillText') written.push(String(args[0])); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  for (const tail of TAILS.slice(0, 6)) assert.ok(written.includes(tail), `the finished picture shows ${tail}`);
  assert.ok(written.includes('(nothing)'), 'an empty text is shown as nothing');
  for (const text of ['kept', 'dropped', 'target', 'cut off at the limit', 'not a complete object', 'stopped by a filter', 'kept: 3 of 7', '45: the kept outputs', '196: the outputs that were cut off']) assert.ok(written.includes(text), text);
  assert.equal(written.filter((text) => text === 'kept').length, 3);
  assert.equal(written.filter((text) => text === 'dropped').length, 4);
});

test('the bars are drawn to scale: tokens against the limit, and the two mean lengths of tickets', () => {
  const rects = [];
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { if (key === 'fillRect') rects.push(args); return undefined; }),
    set: () => true,
  });
  drawScene(ctx, scene(timeline.duration));
  const widths = rects.map(([, , width]) => width);
  const limitBar = Math.max(...data.outputs.map((output) => output.tokens));
  assert.equal(limitBar, data.limit);
  // The bar of an output that ran into the limit is the widest token bar, and every other bar is its share of it.
  const full = widths.filter((width) => width === 150).length;
  assert.equal(full, 2, 'two bars reach the limit');
  for (const output of data.outputs.filter((entry) => entry.tokens > 0)) assert.ok(widths.some((width) => Math.abs(width - 150 * output.tokens / data.limit) < 1e-9), `${output.id} has a bar for its ${output.tokens} tokens`);
  // The two mean lengths: one bar is 196 / 45 times as long as the other.
  assert.ok(widths.includes(90) && widths.includes(392), 'two pixels for a word: 45 and 196 words');
  // While the bars grow they are shorter, and they never overshoot.
  const growing = [];
  const early = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { if (key === 'fillRect') growing.push(args[2]); return undefined; }),
    set: () => true,
  });
  drawScene(early, scene(beatOf('intro').start + 1.6));
  assert.ok(growing.some((width) => width > 0 && width < 150 * 22 / 32), 'a bar is on its way');
  assert.ok(growing.filter((width) => width !== W).every((width) => width <= 150));
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat, from = 0) => { const out = []; for (let t = beat.start + from; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const firstIn = (beat, seen) => momentsIn(beat).find((t) => seen(t));
// A text comes into place from `offset` px away along `axis` (above or to the left when negative), only toward it.
const settles = (match, beat, what, rest, offset, axis = 'y') => {
  const at = [];
  for (const t of momentsIn(beat)) {
    const item = drawnAt(t).texts.find((each) => match(each) && each.alpha > 0);
    if (item) at.push(item[axis]);
  }
  rising(at.map((value) => (offset < 0 ? value : -value)), what);
  assert.ok(distinct(at) >= 4 && near(at[0], rest + offset, 1) && near(at[at.length - 1], rest), `${what} comes ${Math.abs(offset)} px into place`);
};
const dropsIn = (match, beat, what, rest) => settles(match, beat, what, rest, -DROP);
const ringsOf = (drawn, color, box) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0
  && near((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6));
const closesIn = (beat, color, box, what) => {
  const widths = [];
  for (const t of momentsIn(beat)) {
    const [ringed] = ringsOf(drawnAt(t), color, box);
    if (ringed) widths.push(ringed.box[2] - ringed.box[0]);
  }
  rising(widths.map((w) => -w), what);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2]), `${what} is seen closing in`);
  assert.equal(ringsOf(drawnAt(beat.start + beat.duration - 0.01), color, box).length, 0, `${what} is gone before the step ends`);
  return firstIn(beat, (t) => ringsOf(drawnAt(t), color, box).length > 0);
};
const indexOfId = (id) => trace.outputs.findIndex((output) => output.id === id);
const verdictBox = (index) => [VERDICT_X - 3, rowY(index) - 3, 68, CHIP_H + 6];
const idBox = (index) => [LEFT - 4, rowY(index), 22, CHIP_H];
const width = (text) => text.length * 10.5 * 0.6;
const inRow = (index) => (item) => item.y > rowY(index) + 13 - DROP - 1 && item.y < rowY(index) + 13 + 1;

test('each row drops into place, one after another, and the limit draws down the table to the last row', () => {
  const beat = beatOf('intro');
  const firsts = trace.outputs.map((output, index) => {
    dropsIn((item) => item.text === output.id && item.x === LEFT && inRow(index)(item), beat, `the id ${output.id}`, rowY(index) + 13);
    dropsIn((item) => item.text === output.finish && item.x === REASON_X && inRow(index)(item), beat, `the reason of ${output.id}`, rowY(index) + 13);
    return firstIn(beat, (t) => drawnAt(t).texts.some((item) => item.text === output.id && item.alpha > 0));
  });
  rising(firsts, 'the rows come in order');
  assert.equal(new Set(firsts.map((t) => t.toFixed(2))).size, firsts.length, 'one after another');
  const dashes = (drawn) => drawn.rects.filter((item) => item.color === COLOR.ink && near(item.w, 1) && near(item.h, 3) && near(item.x, BAR_X + BAR_W)).map((item) => item.y);
  const lists = momentsIn(beat).map((t) => dashes(drawnAt(t)));
  const sizes = lists.map((list) => list.length);
  rising(sizes, 'the limit');
  assert.ok(distinct(sizes) >= 5, 'the limit is seen drawing down');
  for (const list of lists) list.forEach((y, k) => assert.ok(near(y, 70 + 6 * k), 'from the top down, with no gap'));
  assert.equal(sizes[sizes.length - 1], Math.ceil((ROW_Y + trace.outputs.length * ROW_STEP - 6 - 70) / 6), 'down to the last row');
  dropsIn((item) => item.text === `limit ${trace.limit}`, beat, 'its label', 64);
});

test('the end of each text slides into view, row by row, and its amber target label drops in after it', () => {
  const beat = beatOf('shipped');
  const firsts = trace.outputs.map((output, index) => {
    const y = rowY(index);
    const tail = output.tail || '(nothing)';
    settles((item) => item.text === tail && near(item.y, y + 13), beat, `the end of ${output.id}`, TAIL_X, SLIDE, 'x');
    const tops = [];
    for (const t of momentsIn(beat)) {
      const outline = drawnAt(t).strokes.find((item) => item.color === COLOR.amber && near(item.x, SHIPPED_X + 0.5) && item.y > y + 0.5 - DROP - 1 && item.y < y + 1 && item.alpha > 0);
      if (outline) tops.push(outline.y);
    }
    rising(tops, `the label of ${output.id}`);
    assert.ok(distinct(tops) >= 4 && near(tops[0], y + 0.5 - DROP, 1) && near(tops[tops.length - 1], y + 0.5), `the label of ${output.id} drops into its row`);
    return firstIn(beat, (t) => drawnAt(t).texts.some((item) => item.text === tail && near(item.y, y + 13) && item.alpha > 0));
  });
  rising(firsts, 'the rows come in order');
  dropsIn((item) => item.text.startsWith('as shipped: all '), beat, 'the line of what shipped', 296);
});

test('the first check walks a box down the reasons, and each output that did not end with stop is dropped as the box reaches it', () => {
  const beat = beatOf('reason');
  const boxOf = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.ink && near(item.box[0], REASON_X - 5) && item.alpha > 0);
  const tops = [];
  for (const t of momentsIn(beat)) {
    const box = boxOf(drawnAt(t));
    if (box) tops.push(box.box[1]);
  }
  rising(tops, 'the box');
  assert.ok(distinct(tops) >= 20, 'the box is seen moving');
  trace.outputs.forEach((output, index) => assert.ok(tops.filter((top) => near(top, rowY(index) - 1, 1e-6)).length >= 5, `the box rests on ${output.id}`));
  trace.outputs.forEach((output, index) => {
    const first = firstIn(beat, (t) => scene(t).rows[index].verdict > 0);
    if (output.finish === 'stop') { assert.equal(first, undefined, `${output.id} waits for the second check`); return; }
    const box = boxOf(drawnAt(first));
    assert.ok(box && near(box.box[1], rowY(index) - 1, 1e-6), `the box is on ${output.id} as it is dropped`);
    assert.ok(first > beat.start + reasonArrival(index) - 1e-9 && first < beat.start + reasonArrival(index) + 0.021, 'just as it arrives');
    assert.equal(output.problem, output.finish, `${output.id} is dropped for its reason, ${output.finish}`);
    dropsIn((item) => item.text === 'dropped' && near(item.x, VERDICT_X + 31) && inRow(index)(item), beat, `the verdict of ${output.id}`, rowY(index) + 13);
    dropsIn((item) => item.x === WHY_X && inRow(index)(item), beat, `the reason given for ${output.id}`, rowY(index) + 13);
  });
  assert.equal(boxOf(drawnAt(beat.start + beat.duration - 0.01)), undefined, 'the box is gone before the step ends');
});

test('the second check reads along each text that ended with stop, turns its end green or red only then, and rings the one that breaks off', () => {
  const beat = beatOf('text');
  const stopped = trace.outputs.map((output, index) => ({ output, index })).filter(({ output }) => output.finish === 'stop');
  assert.deepEqual(stopped.map(({ output }) => output.id), ['t1', 't3', 't4', 't6']);
  const judged = stopped.map(({ output, index }) => {
    const y = rowY(index);
    const lengths = [];
    let last = null;
    for (const t of momentsIn(beat)) {
      const line = drawnAt(t).rects.find((item) => item.color === COLOR.ink && near(item.x, TAIL_X) && near(item.y, y + 17) && near(item.h, 2));
      if (line) { lengths.push(line.w); last = t; }
    }
    rising(lengths, `the reading of ${output.id}`);
    assert.ok(distinct(lengths) >= 5 && lengths[lengths.length - 1] > 0.99 * width(output.tail) && lengths.every((w) => w <= width(output.tail) + 1e-9), `the text of ${output.id} is seen read to its end`);
    const at = firstIn(beat, (t) => scene(t).rows[index].verdict > 0);
    assert.ok(at > last, `${output.id} is judged once its text is read`);
    const colourOf = (t) => drawnAt(t).texts.find((item) => item.text === output.tail && near(item.y, y + 13)).color;
    assert.equal(colourOf(last), COLOR.ink, 'its end is not coloured before it is read');
    assert.equal(colourOf(beat.start + beat.duration - 0.01), problem(data.outputs[index]) === null ? COLOR.green : COLOR.red, 'green exactly when the text parses as an object');
    dropsIn((item) => near(item.x, VERDICT_X + 31) && inRow(index)(item), beat, `the verdict of ${output.id}`, rowY(index) + 13);
    return at;
  });
  rising(judged, 'the texts are read in order');
  const broken = stopped.filter(({ output }) => output.problem !== null);
  assert.deepEqual(broken.map(({ output }) => output.id), ['t6']);
  for (const { output, index } of broken) {
    const ringed = closesIn(beat, COLOR.red, [TAIL_X - 4, rowY(index), width(output.tail) + 8, CHIP_H], `the ring on the end of ${output.id}`);
    assert.ok(ringed >= judged[stopped.findIndex((entry) => entry.index === index)] - 1e-9, 'once it is judged');
  }
});

test('the tally rings the verdicts in the order the counts name them: the kept outputs, then the dropped ones by what was wrong', () => {
  const beat = beatOf('kept');
  dropsIn((item) => item.text === `kept: ${trace.kept.length} of ${trace.outputs.length}`, beat, 'the count of the kept outputs', 316);
  dropsIn((item) => item.text.startsWith('dropped: '), beat, 'the count of the dropped outputs', 316);
  const groups = [trace.kept, ...trace.reasons.map((entry) => trace.outputs.filter((output) => output.problem === entry.problem).map((output) => output.id))];
  assert.deepEqual(groups, [['t1', 't3', 't4'], ['t2', 't5'], ['t6'], ['t7']]);
  assert.deepEqual(groups.slice(1).map((ids) => ids.length), trace.reasons.map((entry) => entry.count), 'each group is as large as its count');
  const firsts = groups.map((ids, group) => ids.map((id) => closesIn(beat, group === 0 ? COLOR.green : COLOR.red, verdictBox(indexOfId(id)), `the ring on ${id}`)));
  for (let group = 1; group < firsts.length; group += 1) assert.ok(Math.min(...firsts[group]) > Math.max(...firsts[group - 1]), 'group after group');
  const counted = firstIn(beat, (t) => scene(t).counts.alpha === 1);
  assert.ok(Math.min(...firsts.flat()) >= counted, 'the counts are in before the tally');
});

test('the labels of the two bars of words ride their ends, while rings mark the rows whose tickets each bar averages', () => {
  const beat = beatOf('bias');
  const bars = [[346, COLOR.green, `${trace.meanKept}: the kept outputs`], [366, COLOR.red, `${trace.meanCut}: the outputs that were cut off`]];
  const xs = bars.map(() => []);
  for (const t of momentsIn(beat)) {
    const drawn = drawnAt(t);
    bars.forEach(([y, color, text], k) => {
      const label = drawn.texts.find((item) => item.text === text && item.alpha > 0);
      if (!label) return;
      const bar = drawn.rects.find((item) => item.color === color && near(item.x, WORDS_X) && near(item.y, y));
      assert.ok(bar && near(label.x, bar.x + bar.w + 8, 1e-6), `${text} rides the end of its bar`);
      xs[k].push(label.x);
    });
  }
  xs.forEach((list, k) => { rising(list, bars[k][2]); assert.ok(distinct(list) >= 5, `${bars[k][2]} is seen riding`); });
  assert.ok(near(xs[0][xs[0].length - 1], WORDS_X + Number(trace.meanKept) * WORD_PX + 8) && near(xs[1][xs[1].length - 1], WORDS_X + Number(trace.meanCut) * WORD_PX + 8));
  const cut = trace.outputs.filter((output) => output.finish === 'length').map((output) => output.id);
  const keptRings = trace.kept.map((id) => closesIn(beat, COLOR.green, idBox(indexOfId(id)), `the ring on ${id}`));
  const cutRings = cut.map((id) => closesIn(beat, COLOR.red, idBox(indexOfId(id)), `the ring on ${id}`));
  assert.ok(Math.max(...keptRings) < Math.min(...cutRings), 'the kept rows first, as their bar grows first');
  const words = (ids) => meanWords(ids.map((id) => data.outputs[indexOfId(id)])).toFixed(0);
  assert.deepEqual([words(trace.kept), words(cut)], [trace.meanKept, trace.meanCut], 'each bar is the mean of the rows it rings');
});

test('the marks of the outputs worth a second try grow beside their rows, and a ring marks the one dropped for good', () => {
  const beat = beatOf('practice');
  assert.deepEqual(trace.again, toSendAgain(data.outputs));
  const firsts = trace.again.map((id) => {
    const index = indexOfId(id);
    const heights = [];
    for (const t of momentsIn(beat)) {
      const mark = drawnAt(t).rects.find((item) => item.color === COLOR.amber && near(item.x, LEFT - 12) && near(item.y, rowY(index)) && item.alpha > 0);
      if (mark) heights.push(mark.h);
    }
    rising(heights, `the mark of ${id}`);
    assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], CHIP_H), `the mark of ${id} is seen growing beside its row`);
    return firstIn(beat, (t) => drawnAt(t).rects.some((item) => item.color === COLOR.amber && near(item.x, LEFT - 12) && near(item.y, rowY(index)) && item.alpha > 0));
  });
  rising(firsts, 'one after another, down the rows');
  for (const id of trace.forGood) closesIn(beat, COLOR.red, verdictBox(indexOfId(id)), `the ring on ${id}, dropped for good`);
  dropsIn((item) => item.text.startsWith('practice: '), beat, 'the practice line', 418);
});

test('the finished picture holds none of the passing marks', () => {
  const drawn = drawnAt(timeline.duration);
  assert.equal(drawn.paths.filter((item) => item.kind === 'stroke').length, 0, 'no box and no ring');
  assert.equal(drawn.strokes.length, trace.outputs.length, 'only the seven target labels');
  assert.equal(drawn.rects.filter((item) => item.color === COLOR.ink && near(item.x, TAIL_X)).length, 0, 'no reading line');
});
