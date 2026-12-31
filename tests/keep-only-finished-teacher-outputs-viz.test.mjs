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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): six outputs of a food delivery app's
// teacher, which had a limit of 24 tokens, and seven of an airline's, which had a limit of 40. Their traces
// (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold each to what
// the lesson's own outputs are held to, against what is found here apart from the model: a scan of each text's
// brackets and quotes, the counts and the means worked out in whole numbers, and the captions, the texts and the boxes
// of the figure written from those.
import { createHash } from 'node:crypto';
import { PREFIX } from '../scenarios/keep-only-finished-teacher-outputs/visuals/finishedOutputsModel.js';
import { frame } from './helpers/lesson-motion.mjs';

const ALTERNATES = read('../scenarios/keep-only-finished-teacher-outputs/python/fixtures/alternate-inputs.json');
const ALTERNATE_TRACES = read('../scenarios/keep-only-finished-teacher-outputs/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's outputs");
const FURTHER_LABELS = ["a food delivery app's outputs", "an airline's outputs"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
// Every frame of a step, every 0.02 s, drawn once for each input.
const framesIn = (() => {
  const kept = new Map();
  return (replay, kind) => {
    const key = `${replay.label}\n${kind}`;
    if (!kept.has(key)) kept.set(key, momentsIn(beatIn(replay, kind)).map((t) => [t, drawnFor(replay, t)]));
    return kept.get(key);
  };
})();
const firstOf = (frames, seen) => frames.find(([, drawn]) => seen(drawn))?.[0];
// A text comes into place from `offset` px away along `axis` (above or to the left when negative), only toward it.
const settlesOn = (frames, match, what, rest, offset, axis = 'y') => {
  const at = frames.map(([, drawn]) => drawn.texts.find((each) => match(each) && each.alpha > 0)).filter(Boolean).map((item) => item[axis]);
  rising(at.map((value) => (offset < 0 ? value : -value)), what);
  assert.ok(distinct(at) >= 4 && near(at[0], rest + offset, 1) && near(at[at.length - 1], rest), `${what} comes ${Math.abs(offset)} px into place`);
};
const dropsOn = (frames, match, what, rest) => settlesOn(frames, match, what, rest, -DROP);
// A ring closes in on its box from CLOSE_IN px outside it, only inward, and is gone before its step ends; the moment
// it is first seen.
const closesOn = (replay, frames, color, box, what) => {
  const widths = frames.map(([, drawn]) => ringsOf(drawn, color, box)[0]).filter(Boolean).map((ringed) => ringed.box[2] - ringed.box[0]);
  rising(widths.map((w) => -w), what);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2]), `${what} is seen closing in`);
  const beat = replay.timeline.beats.find((each) => each.start <= frames[0][0] + 1e-9 && frames[0][0] < each.start + each.duration);
  assert.equal(ringsOf(drawnFor(replay, beat.start + beat.duration - 0.01), color, box).length, 0, `${what} is gone before the step ends`);
  return firstOf(frames, (drawn) => ringsOf(drawn, color, box).length > 0);
};
const placeOf = (input, id) => input.outputs.findIndex((output) => output.id === id);

// What an input comes to, found here apart from the model: an output is kept when it ended with stop and the scan of
// its brackets and quotes finds its object closed, and is otherwise dropped for its reason for ending, or as broken;
// the reasons are counted in the order they come up; the mean of some tickets is the nearest whole number of words,
// worked out in whole numbers; the outputs worth a second try are those cut off and those that broke off, and the
// others that were dropped are dropped for good; and the end of a text is its last 18 characters.
const SHORT = { length: 'cut off at the limit', broken: 'not a complete object', filtered: 'stopped by a filter' };
const studyOf = (input) => {
  const { outputs } = input;
  const problems = outputs.map((output) => (output.finish !== 'stop' ? output.finish : (closed(output.text) ? null : 'broken')));
  const ids = (keep) => outputs.filter((output, index) => keep(output, index)).map((output) => output.id);
  const reasons = [];
  problems.forEach((code) => {
    if (code === null) return;
    const entry = reasons.find(([seen]) => seen === code);
    if (entry) entry[1] += 1; else reasons.push([code, 1]);
  });
  const mean = (group) => {
    const total = group.reduce((sum, output) => sum + output.words, 0);
    return Math.floor((2 * total + group.length) / (2 * group.length));
  };
  const kept = ids((output, index) => problems[index] === null);
  const again = ids((output, index) => problems[index] === 'length' || problems[index] === 'broken');
  return { problems, reasons, kept, again, forGood: ids((output, index) => problems[index] !== null && !again.includes(output.id)),
    cut: ids((output) => output.finish === 'length'), broken: ids((output, index) => problems[index] === 'broken'), filtered: ids((output) => output.finish === 'filtered'),
    meanKept: mean(outputs.filter((output, index) => problems[index] === null)), meanCut: mean(outputs.filter((output) => output.finish === 'length')),
    tails: outputs.map((output) => output.text.slice(Math.max(0, output.text.length - 18))) };
};
// The trace an input gives, written here from what it comes to.
const expectedOf = (input) => {
  const s = studyOf(input);
  return { limit: input.limit,
    outputs: input.outputs.map((output, index) => ({ id: output.id, finish: output.finish, tokens: output.tokens, words: output.words, tail: s.tails[index], problem: s.problems[index],
      why: s.problems[index] === null ? null : input.why[s.problems[index]], again: s.again.includes(output.id) })),
    kept: s.kept, reasons: s.reasons.map(([code, count]) => ({ problem: code, why: input.why[code], count })), meanKept: String(s.meanKept), meanCut: String(s.meanCut),
    again: s.again, forGood: s.forGood };
};
// What the captions claim of an input, held to what it comes to: exactly one output says stop while its text breaks
// off, exactly one was stopped by a filter and two ran into the limit, so two or more are kept; the outputs that ran
// into the limit are those with as many tokens as the limit; every ticket cut off is longer than every kept one, and
// no mean is at a half; and the practice sends again the outputs cut off and the one that broke off, in order, and
// drops the one a filter stopped for good.
const claimsHold = (input, label) => {
  const s = studyOf(input);
  assert.deepEqual([s.broken.length, s.filtered.length, s.cut.length], [1, 1, 2], `${label}: one broke off, one was stopped by a filter, and two ran into the limit`);
  assert.ok(s.kept.length >= 2 && s.kept.length + 4 === input.outputs.length, `${label}: ${s.kept.length} are kept`);
  assert.deepEqual(input.outputs.filter((output) => output.tokens === input.limit).map((output) => output.id), s.cut, `${label}: the outputs that ran into the limit wrote as many tokens`);
  const words = (ids) => ids.map((id) => input.outputs[placeOf(input, id)].words);
  assert.ok(Math.max(...words(s.kept)) < Math.min(...words(s.cut)), `${label}: every ticket cut off is longer than every kept one`);
  for (const ids of [s.kept, s.cut]) {
    const total = words(ids).reduce((sum, value) => sum + value, 0);
    assert.notEqual((2 * total) % (2 * ids.length), ids.length, `${label}: the mean of ${ids.join(' ')} is not at a half`);
  }
  assert.deepEqual(s.again, input.outputs.filter((output) => s.cut.includes(output.id) || s.broken.includes(output.id)).map((output) => output.id), `${label}: sent again`);
  assert.deepEqual(s.forGood, s.filtered, `${label}: dropped for good`);
  assert.deepEqual(s.again, toSendAgain(input.outputs), `${label}: what the practice answer sends again`);
};
// The seven captions, written here from what the input comes to.
const captionsFor = (input) => {
  const s = studyOf(input);
  const listed = (ids) => (ids.length > 2 ? `${ids.slice(0, -1).join(', ')}, and ${ids.at(-1)}` : ids.join(' and '));
  const n = input.outputs.length;
  const dropped = n - s.kept.length;
  return [
    `${n} outputs of the teacher. Each has a reason for ending, and the tokens it wrote. The limit was ${input.limit} tokens, and ${s.cut.length} outputs ran into it.`,
    `As shipped, every output became a training target. Look at how the texts end: ${dropped} of the ${n} are not finished answers.`,
    `First, the reason for ending. Only stop means that the teacher was done. ${s.cut.length} outputs ran into the limit, and ${s.filtered.length} was stopped by a filter.`,
    `Then the text itself. ${listed(s.broken)} says stop, and its text breaks off: it is not a complete JSON object. The reason for ending is needed, and it is not enough.`,
    `${s.kept.length} of ${n} outputs are kept, and the other ${dropped} are counted by what was wrong with them.`,
    `Dropping is not neutral. The tickets of the outputs that were cut off have ${s.meanCut} words on average, and those of the kept outputs ${s.meanKept}. The student would never see a long ticket.`,
    `Practice variation: list what is worth a second try. ${listed(s.again)} go to the teacher again, the ones that were cut off with a higher limit. ${listed(s.forGood)} would be stopped by the filter again, and is dropped for good.`,
  ];
};
// Every text of the finished picture, written here from what the input comes to: what it says, where it stands, and
// its color.
const INK = COLOR.ink, DIM = COLOR.dim, GREEN = COLOR.green, AMBER = COLOR.amber, RED = COLOR.red, TINT = COLOR.tint, BG = '#0d1119';
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const n = input.outputs.length;
  const out = [['a training target has to be an answer the teacher finished', LEFT, 30, INK], ['id', LEFT, 64, DIM], ['reason', REASON_X, 64, DIM], ['tokens', BAR_X, 64, DIM],
    ['the text ends with', TAIL_X, 64, DIM], ['as shipped', SHIPPED_X, 64, AMBER], ['this lesson', VERDICT_X, 64, GREEN], [`limit ${input.limit}`, BAR_X + BAR_W, 64, INK]];
  input.outputs.forEach((output, index) => {
    const y = ROW_Y + index * ROW_STEP + 13;
    const verdict = s.problems[index];
    out.push([output.id, LEFT, y, INK], [output.finish, REASON_X, y, output.finish === 'stop' ? DIM : INK], [String(output.tokens), BAR_X + BAR_W + 10, y, DIM],
      [s.tails[index] || '(nothing)', TAIL_X, y, output.finish === 'stop' ? (verdict === null ? GREEN : RED) : INK], ['target', SHIPPED_X + 30, y, AMBER],
      [verdict === null ? 'kept' : 'dropped', VERDICT_X + 31, y, BG]);
    if (verdict !== null) out.push([SHORT[verdict], WHY_X, y, RED]);
  });
  out.push([`as shipped: all ${n} were training targets, and ${n - s.kept.length} of them were not finished answers`, LEFT, 296, AMBER], [`kept: ${s.kept.length} of ${n}`, LEFT, 316, GREEN],
    [`dropped: ${s.reasons.map(([code, count]) => `${count} ${SHORT[code]}`).join(', ')}`, BAR_X, 316, RED], ['words of the ticket,', LEFT, 356, DIM], ['on average', LEFT, 374, DIM],
    [`${s.meanKept}: the kept outputs`, WORDS_X + s.meanKept * WORD_PX + 8, 356, GREEN], [`${s.meanCut}: the outputs that were cut off`, WORDS_X + s.meanCut * WORD_PX + 8, 376, RED],
    [`practice: ${s.again.join(', ')} go to the teacher again; ${s.forGood.join(', ')} is dropped for good`, LEFT, 418, AMBER],
    ['sent again (practice)', LEFT + 12, 459, DIM], ['tokens written', 258, 459, DIM], ['the limit of the teacher', 410, 459, DIM]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color]) => [text, color, 1]), `${what}: the texts, their colors, all solid`);
  got.forEach(([text, x, y], index) => assert.ok(near(x, want[index][1], 1e-6) && near(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
// The boxes of the finished picture, in the order they are drawn: the background; the dashes of the limit, from the
// top down to the last row; for each row the mark of an output sent again, the bar of its tokens, its share of the
// limit, and its verdict; the two bars of words, two pixels a word; and the key. Then the amber outline of each
// target label. No ring, box or reading line is left.
const sameShapes = (drawn, input, what) => {
  const s = studyOf(input);
  const rects = [[0, 0, W, H, BG]];
  for (let y = 70; y < ROW_Y + input.outputs.length * ROW_STEP - 6; y += 6) rects.push([BAR_X + BAR_W, y, 1, 3, INK]);
  const strokes = [];
  input.outputs.forEach((output, index) => {
    const y = ROW_Y + index * ROW_STEP;
    if (s.again.includes(output.id)) rects.push([LEFT - 12, y, 4, CHIP_H, AMBER]);
    if (output.tokens > 0) rects.push([BAR_X, y + 4, BAR_W * output.tokens / input.limit, 10, TINT]);
    rects.push([VERDICT_X, y, 62, CHIP_H, s.problems[index] === null ? GREEN : RED]);
    strokes.push([SHIPPED_X + 0.5, y + 0.5, 59, CHIP_H - 1, AMBER]);
  });
  rects.push([WORDS_X, 346, s.meanKept * WORD_PX, 12, GREEN], [WORDS_X, 366, s.meanCut * WORD_PX, 12, RED],
    [LEFT, 448, 4, 14, AMBER], [220, 451, 30, 10, TINT], [400, 447, 1, 3, INK], [400, 453, 1, 3, INK], [400, 459, 1, 3, INK]);
  for (const [kind, got, want] of [['boxes', drawn.rects, rects], ['outlines', drawn.strokes, strokes]]) {
    assert.deepEqual(got.map((item) => [item.color, item.alpha]), want.map((item) => [item[4], 1]), `${what}: the ${kind}, in order, their colors, all solid`);
    got.forEach((item, index) => assert.ok(['x', 'y', 'w', 'h'].every((key, place) => near(item[key], want[index][place], 1e-6)), `${what}: ${kind} ${index} stands at ${want[index].slice(0, 4).join(', ')}`));
  }
  assert.equal(drawn.paths.length, 0, `${what}: no ring and no box is left`);
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + across, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, and no two touch; each count of tokens ends at
// least 10 px before the column of the ends of the texts; and each entry of the key ends at least 10 px before what follows.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
    const still = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    for (const box of still.filter((each) => each.x === BAR_X + BAR_W + 10)) assert.ok(box.right <= TAIL_X - 10 + 1e-9, `${what}: the count ${box.text} ends 10 px before the end of its text`);
    const key = still.filter((box) => box.y === 459);
    assert.deepEqual(key.map((box) => box.text), ['sent again (practice)', 'tokens written', 'the limit of the teacher'], what);
    assert.ok(key[0].right <= 220 - 10 && key[1].right <= 400 - 10, `${what}: each entry of the key ends 10 px before what follows`);
    for (const ring of drawn.paths) assert.ok(ring.box[0] >= 0 && ring.box[2] <= W, `${what}: a ring or a box on the canvas`);
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};

const PUBLISHED = [
  "7 outputs of the teacher. Each has a reason for ending, and the tokens it wrote. The limit was 32 tokens, and 2 outputs ran into it.",
  "As shipped, every output became a training target. Look at how the texts end: 4 of the 7 are not finished answers.",
  "First, the reason for ending. Only stop means that the teacher was done. 2 outputs ran into the limit, and 1 was stopped by a filter.",
  "Then the text itself. t6 says stop, and its text breaks off: it is not a complete JSON object. The reason for ending is needed, and it is not enough.",
  "3 of 7 outputs are kept, and the other 4 are counted by what was wrong with them.",
  "Dropping is not neutral. The tickets of the outputs that were cut off have 196 words on average, and those of the kept outputs 45. The student would never see a long ticket.",
  "Practice variation: list what is worth a second try. t2, t5, and t6 go to the teacher again, the ones that were cut off with a higher limit. t7 would be stopped by the filter again, and is dropped for good.",
];
const PUBLISHED_TEXTS = [
  ["a training target has to be an answer the teacher finished",28,30,"#e9edf6"],
  ["id",28,64,"#9aa5bd"],
  ["reason",64,64,"#9aa5bd"],
  ["tokens",150,64,"#9aa5bd"],
  ["the text ends with",350,64,"#9aa5bd"],
  ["as shipped",520,64,"#f0b94b"],
  ["this lesson",610,64,"#62d98a"],
  ["limit 32",300,64,"#e9edf6"],
  ["t1",28,91,"#e9edf6"],
  ["stop",64,91,"#9aa5bd"],
  ["22",310,91,"#9aa5bd"],
  ["efund one charge\"}",350,91,"#62d98a"],
  ["target",550,91,"#f0b94b"],
  ["kept",641,91,"#0d1119"],
  ["t2",28,119,"#e9edf6"],
  ["length",64,119,"#e9edf6"],
  ["32",310,119,"#9aa5bd"],
  ["he status page was",350,119,"#e9edf6"],
  ["target",550,119,"#f0b94b"],
  ["dropped",641,119,"#0d1119"],
  ["cut off at the limit",682,119,"#e2606c"],
  ["t3",28,147,"#e9edf6"],
  ["stop",64,147,"#9aa5bd"],
  ["23",310,147,"#9aa5bd"],
  ["end a reset link\"}",350,147,"#62d98a"],
  ["target",550,147,"#f0b94b"],
  ["kept",641,147,"#0d1119"],
  ["t4",28,175,"#e9edf6"],
  ["stop",64,175,"#9aa5bd"],
  ["25",310,175,"#9aa5bd"],
  ["he March invoice\"}",350,175,"#62d98a"],
  ["target",550,175,"#f0b94b"],
  ["kept",641,175,"#0d1119"],
  ["t5",28,203,"#e9edf6"],
  ["length",64,203,"#e9edf6"],
  ["32",310,203,"#9aa5bd"],
  ["cted invoice and a",350,203,"#e9edf6"],
  ["target",550,203,"#f0b94b"],
  ["dropped",641,203,"#0d1119"],
  ["cut off at the limit",682,203,"#e2606c"],
  ["t6",28,231,"#e9edf6"],
  ["stop",64,231,"#9aa5bd"],
  ["12",310,231,"#9aa5bd"],
  [": \"a new admin can",350,231,"#e2606c"],
  ["target",550,231,"#f0b94b"],
  ["dropped",641,231,"#0d1119"],
  ["not a complete object",682,231,"#e2606c"],
  ["t7",28,259,"#e9edf6"],
  ["filtered",64,259,"#e9edf6"],
  ["0",310,259,"#9aa5bd"],
  ["(nothing)",350,259,"#e9edf6"],
  ["target",550,259,"#f0b94b"],
  ["dropped",641,259,"#0d1119"],
  ["stopped by a filter",682,259,"#e2606c"],
  ["as shipped: all 7 were training targets, and 4 of them were not finished answers",28,296,"#f0b94b"],
  ["kept: 3 of 7",28,316,"#62d98a"],
  ["dropped: 2 cut off at the limit, 1 not a complete object, 1 stopped by a filter",150,316,"#e2606c"],
  ["words of the ticket,",28,356,"#9aa5bd"],
  ["on average",28,374,"#9aa5bd"],
  ["45: the kept outputs",288,356,"#62d98a"],
  ["196: the outputs that were cut off",590,376,"#e2606c"],
  ["practice: t2, t5, t6 go to the teacher again; t7 is dropped for good",28,418,"#f0b94b"],
  ["sent again (practice)",40,459,"#9aa5bd"],
  ["tokens written",258,459,"#9aa5bd"],
  ["the limit of the teacher",410,459,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'e160021f79ab953d0771e73e57077aab03d039445481b179c4fb2afea527512e';
const FURTHER_CAPTIONS = [
  [
    "6 outputs of the teacher. Each has a reason for ending, and the tokens it wrote. The limit was 24 tokens, and 2 outputs ran into it.",
    "As shipped, every output became a training target. Look at how the texts end: 4 of the 6 are not finished answers.",
    "First, the reason for ending. Only stop means that the teacher was done. 2 outputs ran into the limit, and 1 was stopped by a filter.",
    "Then the text itself. d4 says stop, and its text breaks off: it is not a complete JSON object. The reason for ending is needed, and it is not enough.",
    "2 of 6 outputs are kept, and the other 4 are counted by what was wrong with them.",
    "Dropping is not neutral. The tickets of the outputs that were cut off have 151 words on average, and those of the kept outputs 41. The student would never see a long ticket.",
    "Practice variation: list what is worth a second try. d1, d4, and d6 go to the teacher again, the ones that were cut off with a higher limit. d3 would be stopped by the filter again, and is dropped for good.",
  ],
  [
    "7 outputs of the teacher. Each has a reason for ending, and the tokens it wrote. The limit was 40 tokens, and 2 outputs ran into it.",
    "As shipped, every output became a training target. Look at how the texts end: 4 of the 7 are not finished answers.",
    "First, the reason for ending. Only stop means that the teacher was done. 2 outputs ran into the limit, and 1 was stopped by a filter.",
    "Then the text itself. a2 says stop, and its text breaks off: it is not a complete JSON object. The reason for ending is needed, and it is not enough.",
    "3 of 7 outputs are kept, and the other 4 are counted by what was wrong with them.",
    "Dropping is not neutral. The tickets of the outputs that were cut off have 219 words on average, and those of the kept outputs 48. The student would never see a long ticket.",
    "Practice variation: list what is worth a second try. a2, a3, and a7 go to the teacher again, the ones that were cut off with a higher limit. a5 would be stopped by the filter again, and is dropped for good.",
  ],
];
test('the further inputs replay what the Python solution traces, and every verdict, count and mean is what their texts and tickets come to', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    assert.deepEqual(replay.trace, expectedOf(replay.data), `${replay.label}: the trace is what its texts and tickets come to, found here another way`);
    for (const output of replay.data.outputs) assert.equal(problem(output) === null, output.finish === 'stop' && closed(output.text), `${replay.label}: ${output.id} parses as the scan finds`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another run than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [input.limit, input.outputs[0].id[0], built.kept.join(' '), built.meanKept, built.meanCut, studyOf(input).broken[0],
    placeOf(input, studyOf(input).broken[0]), placeOf(input, studyOf(input).filtered[0]), built.reasons.map((entry) => entry.problem).join(' '), built.again.join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The food delivery app: six outputs and a limit of 24 tokens; d2 and d5 are kept, d1 and d6 were cut off, d4 says
  // stop and breaks off, and a filter stopped d3. The airline: seven outputs and a limit of 40; a1, a4 and a6 are kept,
  // a2 says stop and breaks off, a3 and a7 were cut off, and a filter stopped a5.
  assert.deepEqual(further().map(({ data: input, trace: built }) => [input.limit, input.outputs.length, built.kept, built.reasons.map((entry) => [entry.problem, entry.count]), built.meanKept,
    built.meanCut, built.again, built.forGood]), [
    [24, 6, ['d2', 'd5'], [['length', 2], ['filtered', 1], ['broken', 1]], '41', '151', ['d1', 'd4', 'd6'], ['d3']],
    [40, 7, ['a1', 'a4', 'a6'], [['broken', 1], ['length', 2], ['filtered', 1]], '48', '219', ['a2', 'a3', 'a7'], ['a5']],
  ]);
  // Each reads as a teacher run does: its tokens about a quarter of its characters, and the sentences the lesson's,
  // the first naming its limit.
  for (const { data: input, label } of further()) {
    for (const output of input.outputs) assert.ok(Math.abs(output.text.length / 4 - output.tokens) < 1, `${label}: ${output.id} writes about four characters a token`);
    assert.deepEqual(input.why, { length: `cut off at the limit of ${input.limit} tokens`, filtered: data.why.filtered, broken: data.why.broken }, label);
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its outputs give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its outputs give");
});

test('each further input: each row drops into place, one after another, its bar grows to its share of the limit, and the limit draws down the table to the last row', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const frames = framesIn(replay, 'intro');
    const firsts = input.outputs.map((output, index) => {
      dropsOn(frames, (item) => item.text === output.id && item.x === LEFT && inRow(index)(item), `${label}: the id ${output.id}`, rowY(index) + 13);
      dropsOn(frames, (item) => item.text === output.finish && item.x === REASON_X && inRow(index)(item), `${label}: the reason of ${output.id}`, rowY(index) + 13);
      if (output.tokens > 0) {
        const widths = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === TINT && near(item.x, BAR_X) && near(item.y, rowY(index) + 4))).filter(Boolean).map((item) => item.w);
        rising(widths, `${label}: the bar of ${output.id}`);
        const share = BAR_W * output.tokens / input.limit;
        assert.ok(distinct(widths) >= 5 && widths.every((w) => w <= share + 1e-9) && near(widths.at(-1), share, 1e-6), `${label}: the bar of ${output.id} grows to ${output.tokens} of ${input.limit}`);
      }
      return firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === output.id && item.alpha > 0));
    });
    rising(firsts, `${label}: the rows come in order`);
    assert.equal(new Set(firsts.map((t) => t.toFixed(2))).size, firsts.length, `${label}: one after another`);
    const dashes = (drawn) => drawn.rects.filter((item) => item.color === INK && near(item.w, 1) && near(item.h, 3) && near(item.x, BAR_X + BAR_W)).map((item) => item.y);
    const lists = frames.map(([, drawn]) => dashes(drawn));
    const sizes = lists.map((list) => list.length);
    rising(sizes, `${label}: the limit`);
    assert.ok(distinct(sizes) >= 5, `${label}: the limit is seen drawing down`);
    for (const list of lists) list.forEach((y, k) => assert.ok(near(y, 70 + 6 * k), `${label}: from the top down, with no gap`));
    assert.equal(sizes.at(-1), Math.ceil((ROW_Y + input.outputs.length * ROW_STEP - 6 - 70) / 6), `${label}: down to the last row`);
    dropsOn(frames, (item) => item.text === `limit ${input.limit}`, `${label}: its label`, 64);
  }
});

test('each further input: the end of each text slides into view, row by row, and its amber target label drops in after it', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const frames = framesIn(replay, 'shipped');
    const firsts = input.outputs.map((output, index) => {
      const y = rowY(index);
      const tail = s.tails[index] || '(nothing)';
      settlesOn(frames, (item) => item.text === tail && near(item.y, y + 13), `${label}: the end of ${output.id}`, TAIL_X, SLIDE, 'x');
      const tops = frames.map(([, drawn]) => drawn.strokes.find((item) => item.color === AMBER && near(item.x, SHIPPED_X + 0.5) && item.y > y + 0.5 - DROP - 1 && item.y < y + 1 && item.alpha > 0))
        .filter(Boolean).map((item) => item.y);
      rising(tops, `${label}: the label of ${output.id}`);
      assert.ok(distinct(tops) >= 4 && near(tops[0], y + 0.5 - DROP, 1) && near(tops.at(-1), y + 0.5), `${label}: the label of ${output.id} drops into its row`);
      const shown = firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === tail && near(item.y, y + 13) && item.alpha > 0));
      assert.ok(firstOf(frames, (drawn) => drawn.strokes.some((item) => item.color === AMBER && near(item.x, SHIPPED_X + 0.5) && item.y > y - DROP && item.y < y + 1 && item.alpha > 0)) > shown,
        `${label}: the label of ${output.id} after its text`);
      return shown;
    });
    rising(firsts, `${label}: the rows come in order`);
    // The headers of the two columns drop in with the first row's text and its label.
    dropsOn(frames, (item) => item.text === 'the text ends with' && item.y < 70, `${label}: the header of the texts`, 64);
    dropsOn(frames, (item) => item.text === 'as shipped' && item.y < 70, `${label}: the header of what shipped`, 64);
    assert.equal(firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === 'the text ends with' && item.alpha > 0)), firsts[0], `${label}: with the first text`);
    assert.equal(firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === 'as shipped' && item.alpha > 0)),
      firstOf(frames, (drawn) => drawn.strokes.some((item) => item.color === AMBER && near(item.x, SHIPPED_X + 0.5) && item.alpha > 0)), `${label}: with the first label`);
    dropsOn(frames, (item) => item.text.startsWith('as shipped: all '), `${label}: the line of what shipped`, 296);
  }
});

test('each further input: the first check walks a box down the reasons, and each output that did not end with stop is dropped as the box reaches it', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const beat = beatIn(replay, 'reason');
    const frames = framesIn(replay, 'reason');
    const reasonBox = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === INK && near(item.box[0], REASON_X - 5) && item.alpha > 0);
    const tops = frames.map(([, drawn]) => reasonBox(drawn)).filter(Boolean).map((box) => box.box[1]);
    rising(tops, `${label}: the box`);
    assert.ok(distinct(tops) >= 20, `${label}: the box is seen moving`);
    input.outputs.forEach((output, index) => assert.ok(tops.filter((top) => near(top, rowY(index) - 1, 1e-6)).length >= 5, `${label}: the box rests on ${output.id}`));
    input.outputs.forEach((output, index) => {
      const first = frames.map(([t]) => t).find((t) => replay.at(t).rows[index].verdict > 0);
      if (output.finish === 'stop') { assert.equal(first, undefined, `${label}: ${output.id} waits for the second check`); return; }
      const box = reasonBox(frames.find(([t]) => t === first)[1]);
      assert.ok(box && near(box.box[1], rowY(index) - 1, 1e-6), `${label}: the box is on ${output.id} as it is dropped`);
      assert.ok(first > beat.start + reasonArrival(index) - 1e-9 && first < beat.start + reasonArrival(index) + 0.021, `${label}: just as it arrives`);
      assert.equal(s.problems[index], output.finish, `${label}: ${output.id} is dropped for its reason, ${output.finish}`);
      dropsOn(frames, (item) => item.text === 'dropped' && near(item.x, VERDICT_X + 31) && inRow(index)(item), `${label}: the verdict of ${output.id}`, rowY(index) + 13);
      dropsOn(frames, (item) => item.text === SHORT[output.finish] && item.x === WHY_X && inRow(index)(item), `${label}: the reason given for ${output.id}`, rowY(index) + 13);
    });
    assert.equal(reasonBox(drawnFor(replay, beat.start + beat.duration - 0.01)), undefined, `${label}: the box is gone before the step ends`);
    // The header of the verdicts drops in with the first verdict.
    dropsOn(frames, (item) => item.text === 'this lesson', `${label}: the header of the verdicts`, 64);
    assert.equal(firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === 'this lesson' && item.alpha > 0)),
      frames.map(([t]) => t).find((t) => replay.at(t).rows.some((row) => row.verdict > 0)), `${label}: with the first verdict`);
  }
});

test('each further input: the second check reads along each text that ended with stop, turns its end green or red only then, and rings the one that breaks off', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const beat = beatIn(replay, 'text');
    const frames = framesIn(replay, 'text');
    const stopped = input.outputs.map((output, index) => ({ output, index })).filter(({ output }) => output.finish === 'stop');
    const judged = stopped.map(({ output, index }) => {
      const y = rowY(index);
      const tail = s.tails[index];
      const reading = frames.map(([t, drawn]) => [t, drawn.rects.find((item) => item.color === INK && near(item.x, TAIL_X) && near(item.y, y + 17) && near(item.h, 2))]).filter(([, line]) => line);
      const lengths = reading.map(([, line]) => line.w);
      const last = reading.at(-1)[0];
      rising(lengths, `${label}: the reading of ${output.id}`);
      assert.ok(distinct(lengths) >= 5 && lengths.at(-1) > 0.99 * width(tail) && lengths.every((w) => w <= width(tail) + 1e-9), `${label}: the text of ${output.id} is seen read to its end`);
      const at = frames.map(([t]) => t).find((t) => replay.at(t).rows[index].verdict > 0);
      assert.ok(at > last, `${label}: ${output.id} is judged once its text is read`);
      const colourOf = (drawn) => drawn.texts.find((item) => item.text === tail && near(item.y, y + 13)).color;
      assert.equal(colourOf(frames.find(([t]) => t === last)[1]), INK, `${label}: the end of ${output.id} is not coloured before it is read`);
      assert.equal(colourOf(drawnFor(replay, beat.start + beat.duration - 0.01)), s.problems[index] === null ? GREEN : RED, `${label}: green exactly when the scan finds the object closed`);
      dropsOn(frames, (item) => near(item.x, VERDICT_X + 31) && inRow(index)(item), `${label}: the verdict of ${output.id}`, rowY(index) + 13);
      return at;
    });
    rising(judged, `${label}: the texts are read in order`);
    const broken = stopped.filter(({ index }) => s.problems[index] !== null);
    assert.deepEqual(broken.map(({ output }) => output.id), s.broken, label);
    for (const { output, index } of broken) {
      const ringed = closesOn(replay, frames, RED, [TAIL_X - 4, rowY(index), width(s.tails[index]) + 8, CHIP_H], `${label}: the ring on the end of ${output.id}`);
      assert.ok(ringed >= judged[stopped.findIndex((entry) => entry.index === index)] - 1e-9, `${label}: once it is judged`);
    }
  }
});

test('each further input: the tally rings the verdicts in the order the counts name them, the kept outputs, then the dropped ones by what was wrong', () => {
  const groupsSeen = [];
  for (const replay of further()) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const frames = framesIn(replay, 'kept');
    dropsOn(frames, (item) => item.text === `kept: ${s.kept.length} of ${input.outputs.length}`, `${label}: the count of the kept outputs`, 316);
    dropsOn(frames, (item) => item.text === `dropped: ${s.reasons.map(([code, count]) => `${count} ${SHORT[code]}`).join(', ')}`, `${label}: the count of the dropped outputs`, 316);
    const groups = [s.kept, ...s.reasons.map(([code]) => input.outputs.filter((output, index) => s.problems[index] === code).map((output) => output.id))];
    assert.deepEqual(groups.slice(1).map((ids) => ids.length), s.reasons.map(([, count]) => count), `${label}: each group is as large as its count`);
    groupsSeen.push(groups);
    const firsts = groups.map((ids, group) => ids.map((id) => closesOn(replay, frames, group === 0 ? GREEN : RED, verdictBox(placeOf(input, id)), `${label}: the ring on ${id}`)));
    for (let group = 1; group < firsts.length; group += 1) assert.ok(Math.min(...firsts[group]) > Math.max(...firsts[group - 1]), `${label}: group after group`);
    const counted = frames.map(([t]) => t).find((t) => replay.at(t).counts.alpha === 1);
    assert.ok(Math.min(...firsts.flat()) >= counted, `${label}: the counts are in before the tally`);
  }
  assert.deepEqual(groupsSeen, [[['d2', 'd5'], ['d1', 'd6'], ['d3'], ['d4']], [['a1', 'a4', 'a6'], ['a2'], ['a3', 'a7'], ['a5']]]);
});

test('each further input: the labels of the two bars of words ride their ends, while rings mark the rows whose tickets each bar averages', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const frames = framesIn(replay, 'bias');
    const bars = [[346, GREEN, `${s.meanKept}: the kept outputs`, s.meanKept], [366, RED, `${s.meanCut}: the outputs that were cut off`, s.meanCut]];
    const xs = bars.map(() => []);
    for (const [, drawn] of frames) {
      bars.forEach(([y, color, text], k) => {
        const said = drawn.texts.find((item) => item.text === text && item.alpha > 0);
        if (!said) return;
        const bar = drawn.rects.find((item) => item.color === color && near(item.x, WORDS_X) && near(item.y, y));
        assert.ok(bar && near(said.x, bar.x + bar.w + 8, 1e-6), `${label}: ${text} rides the end of its bar`);
        xs[k].push(said.x);
      });
    }
    xs.forEach((list, k) => {
      rising(list, `${label}: ${bars[k][2]}`);
      assert.ok(distinct(list) >= 5 && near(list.at(-1), WORDS_X + bars[k][3] * WORD_PX + 8), `${label}: ${bars[k][2]} is seen riding to ${bars[k][3]} words`);
    });
    const keptRings = s.kept.map((id) => closesOn(replay, frames, GREEN, idBox(placeOf(input, id)), `${label}: the ring on ${id}`));
    const cutRings = s.cut.map((id) => closesOn(replay, frames, RED, idBox(placeOf(input, id)), `${label}: the ring on ${id}`));
    assert.ok(Math.max(...keptRings) < Math.min(...cutRings), `${label}: the kept rows first, as their bar grows first`);
  }
});

test('each further input: the marks of the outputs worth a second try grow beside their rows, and a ring marks the one dropped for good', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const frames = framesIn(replay, 'practice');
    const markOf = (drawn, index) => drawn.rects.find((item) => item.color === AMBER && near(item.x, LEFT - 12) && near(item.y, rowY(index)) && item.alpha > 0);
    const firsts = s.again.map((id) => {
      const index = placeOf(input, id);
      const heights = frames.map(([, drawn]) => markOf(drawn, index)).filter(Boolean).map((mark) => mark.h);
      rising(heights, `${label}: the mark of ${id}`);
      assert.ok(distinct(heights) >= 5 && near(heights.at(-1), CHIP_H), `${label}: the mark of ${id} is seen growing beside its row`);
      return firstOf(frames, (drawn) => markOf(drawn, index) !== undefined);
    });
    rising(firsts, `${label}: one after another, down the rows`);
    assert.equal(new Set(firsts.map((t) => t.toFixed(2))).size, firsts.length, label);
    const marked = input.outputs.filter((output, index) => markOf(frames.at(-1)[1], index)).map((output) => output.id);
    assert.deepEqual(marked, s.again, `${label}: a mark beside each output sent again, and no other`);
    for (const id of s.forGood) closesOn(replay, frames, RED, verdictBox(placeOf(input, id)), `${label}: the ring on ${id}, dropped for good`);
    dropsOn(frames, (item) => item.text === `practice: ${s.again.join(', ')} go to the teacher again; ${s.forGood.join(', ')} is dropped for good`, `${label}: the practice line`, 418);
  }
});

test('each further input: what shipped is shown first, the reasons are checked before the texts, the counts wait for every verdict, and nothing is taken back', () => {
  for (const replay of further()) {
    const { label, data: input, trace: built, timeline: laid } = replay;
    let before = null;
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.at(t);
      assert.equal(at.rows.length, input.outputs.length, label);
      at.rows.forEach((row) => {
        if (row.bar > 0 || row.tailShown > 0) assert.equal(row.shown, 1, `${label}: a row is there before its bar and its text at ${t.toFixed(2)}`);
        if (row.target > 0) assert.ok(row.tailShown > 0, `${label}: the end of a text is shown with its label at ${t.toFixed(2)}`);
        if (row.verdict > 0) assert.equal(row.target, 1, `${label}: what shipped comes before the verdict at ${t.toFixed(2)}`);
        if (row.again > 0) assert.ok(row.verdict === 1 && row.again <= 1 && built.again.includes(row.id), label);
      });
      const byReasonRows = at.rows.filter((row) => !row.stopped);
      const byTextRows = at.rows.filter((row) => row.stopped);
      if (byTextRows.some((row) => row.verdict > 0)) assert.ok(byReasonRows.every((row) => row.verdict === 1), `${label}: the texts are checked after the reasons at ${t.toFixed(2)}`);
      for (const group of [byReasonRows, byTextRows]) {
        for (let index = 1; index < group.length; index += 1) assert.ok(group[index - 1].verdict >= group[index].verdict, `${label}: the verdicts go down the rows at ${t.toFixed(2)}`);
      }
      if (at.shippedLine > 0) assert.ok(at.rows.every((row) => row.target === 1), label);
      if (at.counts.alpha > 0) assert.ok(at.rows.every((row) => row.verdict === 1), `${label}: the counts wait for every verdict at ${t.toFixed(2)}`);
      if (at.bias.alpha > 0) assert.equal(at.counts.alpha, 1, label);
      if (at.bias.grown[1] > 0) assert.equal(at.bias.grown[0], 1, `${label}: one bar after the other`);
      if (at.practice.alpha > 0) assert.ok(at.rows.filter((row) => built.again.includes(row.id)).every((row) => row.again === 1), label);
      const values = [...at.rows.flatMap((row) => [row.shown, row.bar, row.tailShown, row.target, row.verdict, row.again]), at.limitShown, at.shippedLine, at.counts.alpha, at.bias.alpha,
        ...at.bias.grown, at.practice.alpha];
      for (const value of values) assert.ok(value >= 0 && value <= 1, label);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    const afterReasons = replay.at(beatIn(replay, 'reason').start + beatIn(replay, 'reason').duration - 0.01);
    assert.deepEqual(afterReasons.rows.filter((row) => row.verdict === 1).map((row) => row.id), input.outputs.filter((output) => output.finish !== 'stop').map((output) => output.id),
      `${label}: the first check drops what did not end with stop`);
    for (const beat of laid.beats) {
      const end = replay.at(beat.start + beat.duration - 1e-6);
      const values = [...end.rows.flatMap((row) => [row.shown, row.bar, row.tailShown, row.target, row.verdict, row.again]), end.limitShown, end.shippedLine, end.counts.alpha, end.bias.alpha,
        ...end.bias.grown, end.practice.alpha];
      assert.ok(values.every((value) => value === 0 || value === 1), `${label}: everything is in place at the end of ${beat.kind}`);
      assert.equal(drawnFor(replay, beat.start + beat.duration - 1e-6).paths.length, 0, `${label}: no ring and no box at the end of ${beat.kind}`);
    }
  }
});

test('each further input ends on the picture its outputs give, text by text and box by box, every text on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, replay.data, replay.label);
    keepsApart(replay, replay.label);
    assert.equal(replay.at(replay.timeline.duration).finished, true, replay.label);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// input, the food delivery app's or the airline's with changes, a path and a value each (GONE takes the name away), or a whole
// input. Each is drawn (key null), or refused at the first
// limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "the lesson's outputs", "base": "lesson", "changes": [], "key": null},
  {"name": "the lesson's outputs with every number written with a decimal point", "base": null, "changes": [], "input": {"limit": 32.0, "why": {"length": "cut off at the limit of 32 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}, "outputs": [{"id": "t1", "finish": "stop", "tokens": 22.0, "words": 38.0, "text": "{\"category\": \"billing\", \"summary\": \"charged twice in May\", \"next\": \"refund one charge\"}"}, {"id": "t2", "finish": "length", "tokens": 32.0, "words": 212.0, "text": "{\"category\": \"outage\", \"summary\": \"dashboard down for all users in the EU since 9:00, the API still answers, the status page was"}, {"id": "t3", "finish": "stop", "tokens": 23.0, "words": 45.0, "text": "{\"category\": \"access\", \"summary\": \"cannot reset the password\", \"next\": \"send a reset link\"}"}, {"id": "t4", "finish": "stop", "tokens": 25.0, "words": 52.0, "text": "{\"category\": \"billing\", \"summary\": \"wants the invoice as a PDF\", \"next\": \"send the March invoice\"}"}, {"id": "t5", "finish": "length", "tokens": 32.0, "words": 180.0, "text": "{\"category\": \"billing\", \"summary\": \"three invoices for March disagree with the usage export, asks for a corrected invoice and a"}, {"id": "t6", "finish": "stop", "tokens": 12.0, "words": 41.0, "text": "{\"category\": \"access\", \"summary\": \"a new admin can"}, {"id": "t7", "finish": "filtered", "tokens": 0.0, "words": 64.0, "text": ""}]}, "key": null},
  {"name": "no input at all", "base": null, "changes": [], "input": null, "key": "fields"},
  {"name": "a list in place of the input", "base": null, "changes": [], "input": [], "key": "fields"},
  {"name": "an input without its sentences", "base": "food", "changes": [[["why"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "food", "changes": [[["note"], "exported from the teacher run"]], "key": "fields"},
  {"name": "an input with its sentences named reasons", "base": "food", "changes": [[["reasons"], {"length": "cut off at the limit of 24 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["why"], "@gone@"]], "key": "fields"},
  {"name": "a limit of 1", "base": "food", "changes": [[["limit"], 1], [["why"], {"length": "cut off at the limit of 1 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 0, "tokens"], 1], [["outputs", 1, "tokens"], 0], [["outputs", 3, "tokens"], 0], [["outputs", 4, "tokens"], 0], [["outputs", 5, "tokens"], 1]], "key": "limit"},
  {"name": "a limit of 2", "base": "food", "changes": [[["limit"], 2], [["why"], {"length": "cut off at the limit of 2 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 0, "tokens"], 2], [["outputs", 1, "tokens"], 1], [["outputs", 3, "tokens"], 1], [["outputs", 4, "tokens"], 1], [["outputs", 5, "tokens"], 2]], "key": null},
  {"name": "a limit of 9999", "base": "food", "changes": [[["limit"], 9999], [["why"], {"length": "cut off at the limit of 9999 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 0, "tokens"], 9999], [["outputs", 5, "tokens"], 9999]], "key": null},
  {"name": "a limit of 10000", "base": "food", "changes": [[["limit"], 10000], [["why"], {"length": "cut off at the limit of 10000 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 0, "tokens"], 10000], [["outputs", 5, "tokens"], 10000]], "key": "limit"},
  {"name": "a limit of 24.5", "base": "food", "changes": [[["limit"], 24.5]], "key": "limit"},
  {"name": "a limit written as text", "base": "food", "changes": [[["limit"], "24"]], "key": "limit"},
  {"name": "a limit of true", "base": "food", "changes": [[["limit"], true]], "key": "limit"},
  {"name": "sentences that name another limit", "base": "food", "changes": [[["why"], {"length": "cut off at the limit of 32 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}]], "key": "sentences"},
  {"name": "sentences without the one for a filter", "base": "food", "changes": [[["why", "filtered"], "@gone@"]], "key": "sentences"},
  {"name": "sentences with one for an error besides", "base": "food", "changes": [[["why", "error"], "the teacher failed"]], "key": "sentences"},
  {"name": "the sentences in another order", "base": "food", "changes": [[["why"], {"broken": "the text is not a complete JSON object", "length": "cut off at the limit of 24 tokens", "filtered": "stopped by a filter"}]], "key": null},
  {"name": "a sentence written as a list", "base": "food", "changes": [[["why", "filtered"], ["stopped by a filter"]]], "key": "sentences"},
  {"name": "sentences written as a list", "base": "food", "changes": [[["why"], ["cut off at the limit of 24 tokens", "stopped by a filter", "the text is not a complete JSON object"]]], "key": "sentences"},
  {"name": "a sentence with its limit written 24.0", "base": "food", "changes": [[["why", "length"], "cut off at the limit of 24.0 tokens"]], "key": "sentences"},
  {"name": "outputs written as a record", "base": "food", "changes": [[["outputs"], {"d1": {"id": "d1", "finish": "length", "tokens": 24, "words": 163, "text": "{\"category\": \"missing\", \"summary\": \"a dinner for six was marked delivered at 19:55 but never ca"}}]], "key": "outputs"},
  {"name": "eight outputs", "base": "airline", "changes": [[["outputs"], [{"id": "a1", "finish": "stop", "tokens": 26, "words": 47, "text": "{\"category\": \"baggage\", \"summary\": \"bag missing after flight 212 from Lisbon\", \"next\": \"trace the bag\"}"}, {"id": "a2", "finish": "stop", "tokens": 20, "words": 57, "text": "{\"category\": \"seat\", \"summary\": \"paid for an aisle seat on both legs and was given"}, {"id": "a3", "finish": "length", "tokens": 40, "words": 226, "text": "{\"category\": \"rebooking\", \"summary\": \"the connection in Frankfurt was cancelled at the gate, rebooked for the next day with no hotel, paid 140 EUR for a room and"}, {"id": "a4", "finish": "stop", "tokens": 26, "words": 38, "text": "{\"category\": \"refund\", \"summary\": \"wants the unused return leg refunded\", \"next\": \"refund the return leg\"}"}, {"id": "a5", "finish": "filtered", "tokens": 0, "words": 71, "text": ""}, {"id": "a6", "finish": "stop", "tokens": 27, "words": 59, "text": "{\"category\": \"loyalty\", \"summary\": \"miles from the May trip never posted\", \"next\": \"add the missing miles\"}"}, {"id": "a7", "finish": "length", "tokens": 40, "words": 212, "text": "{\"category\": \"assistance\", \"summary\": \"wheelchair help was booked for an 84 year old mother, nobody came to the gate, she missed the connection and waited for"}, {"id": "a8", "finish": "stop", "tokens": 20, "words": 40, "text": "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"}]]], "key": "outputs"},
  {"name": "no outputs", "base": "food", "changes": [[["outputs"], []]], "key": "broken"},
  {"name": "an output without its words", "base": "food", "changes": [[["outputs", 1, "words"], "@gone@"]], "key": "output fields"},
  {"name": "an output with a note besides", "base": "food", "changes": [[["outputs", 1, "note"], "kept"]], "key": "output fields"},
  {"name": "an output with its words named count", "base": "food", "changes": [[["outputs", 1, "count"], 34], [["outputs", 1, "words"], "@gone@"]], "key": "output fields"},
  {"name": "outputs written as a short text", "base": "food", "changes": [[["outputs"], "d1"]], "key": "outputs"},
  {"name": "an output that is null", "base": "food", "changes": [[["outputs", 1], null]], "key": "output fields"},
  {"name": "an output written as a list", "base": "food", "changes": [[["outputs", 1], ["d2", "stop", 19, 34, "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"]]], "key": "output fields"},
  {"name": "an id of three characters", "base": "food", "changes": [[["outputs", 1, "id"], "d10"]], "key": "ids"},
  {"name": "an id of one letter", "base": "food", "changes": [[["outputs", 1, "id"], "d"]], "key": "ids"},
  {"name": "an id with a 0", "base": "food", "changes": [[["outputs", 1, "id"], "d0"]], "key": "ids"},
  {"name": "an id with a capital", "base": "food", "changes": [[["outputs", 1, "id"], "D2"]], "key": "ids"},
  {"name": "an id written as a number", "base": "food", "changes": [[["outputs", 1, "id"], 2]], "key": "ids"},
  {"name": "an id that ends with a new line", "base": "food", "changes": [[["outputs", 1, "id"], "d2\n"]], "key": "ids"},
  {"name": "an id of a letter and 9", "base": "food", "changes": [[["outputs", 1, "id"], "z9"]], "key": null},
  {"name": "an id of two letters and a digit", "base": "food", "changes": [[["outputs", 1, "id"], "dd2"]], "key": "ids"},
  {"name": "an id written as a list", "base": "food", "changes": [[["outputs", 1, "id"], ["d2"]]], "key": "ids"},
  {"name": "two outputs with the same id", "base": "food", "changes": [[["outputs", 1, "id"], "d1"]], "key": "same ids"},
  {"name": "a reason for ending of error", "base": "food", "changes": [[["outputs", 2, "finish"], "error"]], "key": "finish"},
  {"name": "a reason for ending of STOP", "base": "food", "changes": [[["outputs", 1, "finish"], "STOP"]], "key": "finish"},
  {"name": "a reason for ending of true", "base": "food", "changes": [[["outputs", 1, "finish"], true]], "key": "finish"},
  {"name": "a text in single quotes", "base": "food", "changes": [[["outputs", 1, "text"], "{'category': 'refund', 'summary': 'soup missing'}"]], "key": "text"},
  {"name": "a text with a backslash", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"a \\\"quoted\\\" word\"}"]], "key": "text"},
  {"name": "a text over two lines", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\",\n\"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a text with a letter beyond ASCII", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"naïve soup\"}"]], "key": "text"},
  {"name": "a text with NaN, which Python reads and JavaScript does not", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"score\": NaN}"]], "key": "text"},
  {"name": "a text that is a list", "base": "food", "changes": [[["outputs", 1, "text"], "[\"refund\", \"soup missing\"]"]], "key": "text"},
  {"name": "a text with more after its object", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"} and more"]], "key": "text"},
  {"name": "a text with a space before its object", "base": "food", "changes": [[["outputs", 1, "text"], " {\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"]], "key": "text"},
  {"name": "an empty object", "base": "food", "changes": [[["outputs", 1, "text"], "{}"]], "key": "text"},
  {"name": "a key with a capital", "base": "food", "changes": [[["outputs", 1, "text"], "{\"Category\": \"refund\", \"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a key with a digit", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category2\": \"refund\", \"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a value that is a number", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"items\": 2}"]], "key": "text"},
  {"name": "two spaces after a colon", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\":  \"refund\", \"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a text written as a number", "base": "food", "changes": [[["outputs", 1, "text"], 7]], "key": "text"},
  {"name": "a key with an underscore", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"next_step\": \"refund the soup\"}"]], "key": null},
  {"name": "an empty value", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"\"}"]], "key": null},
  {"name": "a text with a new line inside a value", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"soup\nmissing\"}"]], "key": "text"},
  {"name": "a text with a backslash before a letter", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"a back\\slash\"}"]], "key": "text"},
  {"name": "no space after a colon", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\":\"refund\", \"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a text with a space after its object", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"} "]], "key": "text"},
  {"name": "a comma before the end of its object", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\",}"]], "key": "text"},
  {"name": "a text that breaks off at a colon", "base": "food", "changes": [[["outputs", 3, "text"], "{\"category\":"]], "key": null},
  {"name": "a text that breaks off after its first brace", "base": "food", "changes": [[["outputs", 3, "text"], "{"]], "key": null},
  {"name": "an output that ran into the limit with a closed object", "base": "food", "changes": [[["outputs", 0, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"]], "key": "shape"},
  {"name": "an output stopped by a filter with some text", "base": "food", "changes": [[["outputs", 2, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing and the"]], "key": "shape"},
  {"name": "an output that ended with stop and has no text", "base": "food", "changes": [[["outputs", 1, "text"], ""]], "key": "shape"},
  {"name": "an output that ran into the limit and has no text", "base": "food", "changes": [[["outputs", 0, "text"], ""]], "key": "shape"},
  {"name": "a kept output with as many tokens as the limit", "base": "food", "changes": [[["outputs", 1, "tokens"], 24]], "key": "tokens"},
  {"name": "a kept output with 23 tokens", "base": "food", "changes": [[["outputs", 1, "tokens"], 23]], "key": null},
  {"name": "a kept output with 1 token", "base": "food", "changes": [[["outputs", 1, "tokens"], 1]], "key": null},
  {"name": "a kept output with no tokens", "base": "food", "changes": [[["outputs", 1, "tokens"], 0]], "key": "tokens"},
  {"name": "an output cut off one token short of the limit", "base": "food", "changes": [[["outputs", 0, "tokens"], 23]], "key": "tokens"},
  {"name": "an output cut off one token past the limit", "base": "food", "changes": [[["outputs", 0, "tokens"], 25]], "key": "tokens"},
  {"name": "an output stopped by a filter with a token", "base": "food", "changes": [[["outputs", 2, "tokens"], 1]], "key": "tokens"},
  {"name": "tokens written as a fraction", "base": "food", "changes": [[["outputs", 1, "tokens"], 19.5]], "key": "tokens"},
  {"name": "tokens of true", "base": "food", "changes": [[["outputs", 1, "tokens"], true]], "key": "tokens"},
  {"name": "a ticket of no words", "base": "food", "changes": [[["outputs", 2, "words"], 0]], "key": "words"},
  {"name": "a ticket of 2 ** 53 words", "base": "food", "changes": [[["outputs", 2, "words"], 9007199254740992]], "key": "words"},
  {"name": "a ticket of 2 ** 53 - 1 words", "base": "food", "changes": [[["outputs", 2, "words"], 9007199254740991]], "key": null},
  {"name": "words written as text", "base": "food", "changes": [[["outputs", 2, "words"], "58"]], "key": "words"},
  {"name": "words of true", "base": "food", "changes": [[["outputs", 2, "words"], true]], "key": "words"},
  {"name": "no output that says stop while its text breaks off", "base": "food", "changes": [[["outputs", 3, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"]], "key": "broken"},
  {"name": "two outputs that say stop while their text breaks off", "base": "food", "changes": [[["outputs", 4, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing and the"]], "key": "broken"},
  {"name": "no output stopped by a filter", "base": "food", "changes": [[["outputs", 2, "finish"], "stop"], [["outputs", 2, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"], [["outputs", 2, "tokens"], 19]], "key": "filtered"},
  {"name": "two outputs stopped by a filter", "base": "food", "changes": [[["outputs", 1, "finish"], "filtered"], [["outputs", 1, "text"], ""], [["outputs", 1, "tokens"], 0]], "key": "filtered"},
  {"name": "one output cut off", "base": "food", "changes": [[["outputs", 5, "finish"], "stop"], [["outputs", 5, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"], [["outputs", 5, "tokens"], 19]], "key": "cut"},
  {"name": "three outputs cut off", "base": "airline", "changes": [[["outputs", 5, "finish"], "length"], [["outputs", 5, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing and the"], [["outputs", 5, "tokens"], 40]], "key": "again"},
  {"name": "one kept output", "base": "food", "changes": [[["outputs"], [{"id": "d1", "finish": "length", "tokens": 24, "words": 163, "text": "{\"category\": \"missing\", \"summary\": \"a dinner for six was marked delivered at 19:55 but never ca"}, {"id": "d2", "finish": "stop", "tokens": 19, "words": 34, "text": "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"}, {"id": "d3", "finish": "filtered", "tokens": 0, "words": 58, "text": ""}, {"id": "d4", "finish": "stop", "tokens": 15, "words": 52, "text": "{\"category\": \"account\", \"summary\": \"cannot change the phone"}, {"id": "d6", "finish": "length", "tokens": 24, "words": 139, "text": "{\"category\": \"refund\", \"summary\": \"charged twice for an order that the restaurant cancelled, and"}]]], "key": "kept"},
  {"name": "no kept output", "base": "food", "changes": [[["outputs"], [{"id": "d1", "finish": "length", "tokens": 24, "words": 163, "text": "{\"category\": \"missing\", \"summary\": \"a dinner for six was marked delivered at 19:55 but never ca"}, {"id": "d3", "finish": "filtered", "tokens": 0, "words": 58, "text": ""}, {"id": "d4", "finish": "stop", "tokens": 15, "words": 52, "text": "{\"category\": \"account\", \"summary\": \"cannot change the phone"}, {"id": "d6", "finish": "length", "tokens": 24, "words": 139, "text": "{\"category\": \"refund\", \"summary\": \"charged twice for an order that the restaurant cancelled, and"}]]], "key": "kept"},
  {"name": "a kept ticket as long as the shortest cut off", "base": "food", "changes": [[["outputs", 4, "words"], 139]], "key": "longer"},
  {"name": "a kept ticket one word shorter than the shortest cut off", "base": "food", "changes": [[["outputs", 4, "words"], 138]], "key": null},
  {"name": "tickets cut off of 229 words on average", "base": "food", "changes": [[["outputs", 0, "words"], 319]], "key": null},
  {"name": "tickets cut off of 230 words on average", "base": "food", "changes": [[["outputs", 0, "words"], 321]], "key": "label"},
  {"name": "tickets cut off of 229.5 words on average, past the label in both languages", "base": "food", "changes": [[["outputs", 0, "words"], 320]], "key": "label"},
  {"name": "tickets cut off of 228.5 words on average, within the label in both languages", "base": "food", "changes": [[["outputs", 0, "words"], 318]], "key": "half"},
  {"name": "kept tickets of 40.5 words on average", "base": "food", "changes": [[["outputs", 1, "words"], 33]], "key": "half"},
  {"name": "tickets cut off of 151.5 words on average", "base": "food", "changes": [[["outputs", 0, "words"], 164]], "key": "half"},
  {"name": "tickets of 9 and 99 words on average", "base": "food", "changes": [[["outputs", 1, "words"], 1], [["outputs", 4, "words"], 17], [["outputs", 0, "words"], 99], [["outputs", 5, "words"], 99]], "key": null},
  {"name": "the food delivery app's outputs", "base": "food", "changes": [], "key": null},
  {"name": "the airline's outputs", "base": "airline", "changes": [], "key": null},
  {"name": "the airline's outputs with a limit of 9999", "base": "airline", "changes": [[["limit"], 9999], [["why"], {"length": "cut off at the limit of 9999 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 2, "tokens"], 9999], [["outputs", 6, "tokens"], 9999]], "key": null},
  {"name": "the airline's outputs with a kept ticket of 228 words and two cut off of 229", "base": "airline", "changes": [[["outputs", 5, "words"], 228], [["outputs", 2, "words"], 229], [["outputs", 6, "words"], 229]], "key": null},
  {"name": "the food delivery app's outputs with kept tickets of 228 words and two cut off of 229", "base": "food", "changes": [[["outputs", 1, "words"], 228], [["outputs", 4, "words"], 228], [["outputs", 0, "words"], 229], [["outputs", 5, "words"], 229]], "key": null},
];
const BASES = { lesson: data, food: ALTERNATES[0], airline: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)]; else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "no input at all": "the input holds exactly limit, why and outputs",
  "a list in place of the input": "the input holds exactly limit, why and outputs",
  "an input without its sentences": "the input holds exactly limit, why and outputs",
  "an input with a note besides": "the input holds exactly limit, why and outputs",
  "an input with its sentences named reasons": "the input holds exactly limit, why and outputs",
  "a limit of 1": "the limit is 1: a whole number of tokens from 2, so that an output that ended with stop wrote fewer, to 9999, so that each count of tokens ends at least 10 px before the column of the ends of the texts",
  "a limit of 10000": "the limit is 10000: a whole number of tokens from 2, so that an output that ended with stop wrote fewer, to 9999, so that each count of tokens ends at least 10 px before the column of the ends of the texts",
  "a limit of 24.5": "the limit is 24.5: a whole number of tokens from 2, so that an output that ended with stop wrote fewer, to 9999, so that each count of tokens ends at least 10 px before the column of the ends of the texts",
  "a limit written as text": "the limit is \"24\": a whole number of tokens from 2, so that an output that ended with stop wrote fewer, to 9999, so that each count of tokens ends at least 10 px before the column of the ends of the texts",
  "a limit of true": "the limit is true: a whole number of tokens from 2, so that an output that ended with stop wrote fewer, to 9999, so that each count of tokens ends at least 10 px before the column of the ends of the texts",
  "sentences that name another limit": "the sentences are {\"length\":\"cut off at the limit of 32 tokens\",\"filtered\":\"stopped by a filter\",\"broken\":\"the text is not a complete JSON object\"}: those of the lesson, {\"length\":\"cut off at the limit of 24 tokens\",\"filtered\":\"stopped by a filter\",\"broken\":\"the text is not a complete JSON object\"}, the first of which names the limit",
  "sentences without the one for a filter": "the sentences are {\"length\":\"cut off at the limit of 24 tokens\",\"broken\":\"the text is not a complete JSON object\"}: those of the lesson, {\"length\":\"cut off at the limit of 24 tokens\",\"filtered\":\"stopped by a filter\",\"broken\":\"the text is not a complete JSON object\"}, the first of which names the limit",
  "sentences with one for an error besides": "the sentences are {\"length\":\"cut off at the limit of 24 tokens\",\"filtered\":\"stopped by a filter\",\"broken\":\"the text is not a complete JSON object\",\"error\":\"the teacher failed\"}: those of the lesson, {\"length\":\"cut off at the limit of 24 tokens\",\"filtered\":\"stopped by a filter\",\"broken\":\"the text is not a complete JSON object\"}, the first of which names the limit",
  "a sentence written as a list": "the sentences are {\"length\":\"cut off at the limit of 24 tokens\",\"filtered\":[\"stopped by a filter\"],\"broken\":\"the text is not a complete JSON object\"}: those of the lesson, {\"length\":\"cut off at the limit of 24 tokens\",\"filtered\":\"stopped by a filter\",\"broken\":\"the text is not a complete JSON object\"}, the first of which names the limit",
  "sentences written as a list": "the sentences are [\"cut off at the limit of 24 tokens\",\"stopped by a filter\",\"the text is not a complete JSON object\"]: those of the lesson, {\"length\":\"cut off at the limit of 24 tokens\",\"filtered\":\"stopped by a filter\",\"broken\":\"the text is not a complete JSON object\"}, the first of which names the limit",
  "a sentence with its limit written 24.0": "the sentences are {\"length\":\"cut off at the limit of 24.0 tokens\",\"filtered\":\"stopped by a filter\",\"broken\":\"the text is not a complete JSON object\"}: those of the lesson, {\"length\":\"cut off at the limit of 24 tokens\",\"filtered\":\"stopped by a filter\",\"broken\":\"the text is not a complete JSON object\"}, the first of which names the limit",
  "outputs written as a record": "the outputs are {\"d1\":{\"id\":\"d1\",\"finish\":\"length\",\"tokens\":24,\"words\":163,\"text\":\"{\\\"category\\\": \\\"missing\\\", \\\"summary\\\": \\\"a dinner for six was marked delivered at 19:55 but never ca\"}}: a list of at most 7, as seven rows end at 264 px and an eighth would meet the line of what shipped, at 296",
  "eight outputs": "the outputs are 8 outputs: a list of at most 7, as seven rows end at 264 px and an eighth would meet the line of what shipped, at 296",
  "no outputs": "0 outputs end with stop while their text breaks off: exactly one, as the caption of the second check says \"says stop, and its text breaks off\" of it",
  "an output without its words": "an output is {\"id\":\"d2\",\"finish\":\"stop\",\"tokens\":19,\"text\":\"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\", \\\"next\\\": \\\"refund the soup\\\"}\"}: each holds exactly id, finish, tokens, words and text",
  "an output with a note besides": "an output is {\"id\":\"d2\",\"finish\":\"stop\",\"tokens\":19,\"words\":34,\"text\":\"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\", \\\"next\\\": \\\"refund the soup\\\"}\",\"note\":\"kept\"}: each holds exactly id, finish, tokens, words and text",
  "an output with its words named count": "an output is {\"id\":\"d2\",\"finish\":\"stop\",\"tokens\":19,\"text\":\"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\", \\\"next\\\": \\\"refund the soup\\\"}\",\"count\":34}: each holds exactly id, finish, tokens, words and text",
  "outputs written as a short text": "the outputs are \"d1\": a list of at most 7, as seven rows end at 264 px and an eighth would meet the line of what shipped, at 296",
  "an output that is null": "an output is null: each holds exactly id, finish, tokens, words and text",
  "an output written as a list": "an output is [\"d2\",\"stop\",19,34,\"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\", \\\"next\\\": \\\"refund the soup\\\"}\"]: each holds exactly id, finish, tokens, words and text",
  "an id of three characters": "an id is \"d10\": a letter a to z and a digit from 1, as t1, as the ring on an id is 22 px wide",
  "an id of one letter": "an id is \"d\": a letter a to z and a digit from 1, as t1, as the ring on an id is 22 px wide",
  "an id with a 0": "an id is \"d0\": a letter a to z and a digit from 1, as t1, as the ring on an id is 22 px wide",
  "an id with a capital": "an id is \"D2\": a letter a to z and a digit from 1, as t1, as the ring on an id is 22 px wide",
  "an id written as a number": "an id is 2: a letter a to z and a digit from 1, as t1, as the ring on an id is 22 px wide",
  "an id that ends with a new line": "an id is \"d2\\n\": a letter a to z and a digit from 1, as t1, as the ring on an id is 22 px wide",
  "an id of two letters and a digit": "an id is \"dd2\": a letter a to z and a digit from 1, as t1, as the ring on an id is 22 px wide",
  "an id written as a list": "an id is [\"d2\"]: a letter a to z and a digit from 1, as t1, as the ring on an id is 22 px wide",
  "two outputs with the same id": "the ids are d1, d1, d3, d4, d5, d6: no two the same, as each verdict is found by its id",
  "a reason for ending of error": "d3 ended with \"error\": stop, length or filtered, the reasons the captions name",
  "a reason for ending of STOP": "d2 ended with \"STOP\": stop, length or filtered, the reasons the captions name",
  "a reason for ending of true": "d2 ended with true: stop, length or filtered, the reasons the captions name",
  "a text in single quotes": "the text of d2 is \"{'category': 'refund', 'summary': 'soup missing'}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text with a backslash": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"a \\\\\\\"quoted\\\\\\\" word\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text over two lines": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\",\\n\\\"summary\\\": \\\"soup missing\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text with a letter beyond ASCII": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"naïve soup\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text with NaN, which Python reads and JavaScript does not": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\", \\\"score\\\": NaN}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text that is a list": "the text of d2 is \"[\\\"refund\\\", \\\"soup missing\\\"]\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text with more after its object": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\", \\\"next\\\": \\\"refund the soup\\\"} and more\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text with a space before its object": "the text of d2 is \" {\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\", \\\"next\\\": \\\"refund the soup\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "an empty object": "the text of d2 is \"{}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a key with a capital": "the text of d2 is \"{\\\"Category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a key with a digit": "the text of d2 is \"{\\\"category2\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a value that is a number": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\", \\\"items\\\": 2}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "two spaces after a colon": "the text of d2 is \"{\\\"category\\\":  \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text written as a number": "the text of d2 is 7: a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text with a new line inside a value": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup\\nmissing\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text with a backslash before a letter": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"a back\\\\slash\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "no space after a colon": "the text of d2 is \"{\\\"category\\\":\\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\"}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a text with a space after its object": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\", \\\"next\\\": \\\"refund the soup\\\"} \": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "a comma before the end of its object": "the text of d2 is \"{\\\"category\\\": \\\"refund\\\", \\\"summary\\\": \\\"soup missing\\\",}\": a JSON object of string values as the teacher writes one, {\"key\": \"value\", \"key\": \"value\"}, with keys of a to z and _ and values of printable characters but quotes and backslashes, or the start of one, so that JSON.parse and Python's json.loads read it alike",
  "an output that ran into the limit with a closed object": "d1 ended with length and its text is complete: an output that ran into the limit stops before its object closes, one stopped by a filter has no text, and one that ended with stop has some, as the ends of the texts show",
  "an output stopped by a filter with some text": "d3 ended with filtered and its text is cut: an output that ran into the limit stops before its object closes, one stopped by a filter has no text, and one that ended with stop has some, as the ends of the texts show",
  "an output that ended with stop and has no text": "d2 ended with stop and its text is empty: an output that ran into the limit stops before its object closes, one stopped by a filter has no text, and one that ended with stop has some, as the ends of the texts show",
  "an output that ran into the limit and has no text": "d1 ended with length and its text is empty: an output that ran into the limit stops before its object closes, one stopped by a filter has no text, and one that ended with stop has some, as the ends of the texts show",
  "a kept output with as many tokens as the limit": "d2 ended with stop and wrote 24 tokens: one that ended with stop wrote 1 to 23, one that ran into the limit 24, and one stopped by a filter none, so that a bar reaches the limit exactly when its output ran into it",
  "a kept output with no tokens": "d2 ended with stop and wrote 0 tokens: one that ended with stop wrote 1 to 23, one that ran into the limit 24, and one stopped by a filter none, so that a bar reaches the limit exactly when its output ran into it",
  "an output cut off one token short of the limit": "d1 ended with length and wrote 23 tokens: one that ended with stop wrote 1 to 23, one that ran into the limit 24, and one stopped by a filter none, so that a bar reaches the limit exactly when its output ran into it",
  "an output cut off one token past the limit": "d1 ended with length and wrote 25 tokens: one that ended with stop wrote 1 to 23, one that ran into the limit 24, and one stopped by a filter none, so that a bar reaches the limit exactly when its output ran into it",
  "an output stopped by a filter with a token": "d3 ended with filtered and wrote 1 tokens: one that ended with stop wrote 1 to 23, one that ran into the limit 24, and one stopped by a filter none, so that a bar reaches the limit exactly when its output ran into it",
  "tokens written as a fraction": "d2 ended with stop and wrote 19.5 tokens: one that ended with stop wrote 1 to 23, one that ran into the limit 24, and one stopped by a filter none, so that a bar reaches the limit exactly when its output ran into it",
  "tokens of true": "d2 ended with stop and wrote true tokens: one that ended with stop wrote 1 to 23, one that ran into the limit 24, and one stopped by a filter none, so that a bar reaches the limit exactly when its output ran into it",
  "a ticket of no words": "the ticket of d3 has 0 words: a whole number from 1 that JavaScript holds exactly",
  "a ticket of 2 ** 53 words": "the ticket of d3 has 9007199254740992 words: a whole number from 1 that JavaScript holds exactly",
  "words written as text": "the ticket of d3 has \"58\" words: a whole number from 1 that JavaScript holds exactly",
  "words of true": "the ticket of d3 has true words: a whole number from 1 that JavaScript holds exactly",
  "no output that says stop while its text breaks off": "0 outputs end with stop while their text breaks off: exactly one, as the caption of the second check says \"says stop, and its text breaks off\" of it",
  "two outputs that say stop while their text breaks off": "2 outputs end with stop while their text breaks off: exactly one, as the caption of the second check says \"says stop, and its text breaks off\" of it",
  "no output stopped by a filter": "0 outputs were stopped by a filter: exactly one, as the practice says it \"is dropped for good\"",
  "two outputs stopped by a filter": "2 outputs were stopped by a filter: exactly one, as the practice says it \"is dropped for good\"",
  "one output cut off": "1 of the outputs ran into the limit: two or more, as the captions count them in the plural",
  "three outputs cut off": "4 outputs are worth a second try: at most 3, as their marks grow 0.5 s apart from 0.5 s and three have grown when the practice line rises in at 2.2 s",
  "one kept output": "1 of the outputs can be kept: two or more, as the captions count them in the plural",
  "no kept output": "0 of the outputs can be kept: two or more, as the captions count them in the plural",
  "a kept ticket as long as the shortest cut off": "a kept output's ticket has 139 words and one cut off 139: every ticket cut off is longer than every kept one, as the caption says the student would never see a long ticket",
  "tickets cut off of 230 words on average": "the label of the bar of the tickets cut off would end at 872.2 px: by 872, the margin of the left",
  "tickets cut off of 229.5 words on average, past the label in both languages": "the label of the bar of the tickets cut off would end at 872.2 px: by 872, the margin of the left",
  "tickets cut off of 228.5 words on average, within the label in both languages": "the tickets of the outputs cut off have 228.5 words on average, a half: toFixed and Python's format round a half apart",
  "kept tickets of 40.5 words on average": "the tickets of the outputs kept have 40.5 words on average, a half: toFixed and Python's format round a half apart",
  "tickets cut off of 151.5 words on average": "the tickets of the outputs cut off have 151.5 words on average, a half: toFixed and Python's format round a half apart",
};
// The limit each refusal names, read from its words, in the model's order.
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['limit', /^the limit is /],
  ['sentences', /^the sentences are /],
  ['outputs', /^the outputs are /],
  ['output fields', /^an output is /],
  ['ids', /^an id is /],
  ['same ids', /^the ids are /],
  ['finish', /^\S+ ended with .+: stop, length or filtered, the reasons /],
  ['text', /^the text of /],
  ['shape', /^\S+ ended with (stop|length|filtered) and its text is /],
  ['tokens', /^\S+ ended with (stop|length|filtered) and wrote /],
  ['words', /^the ticket of /],
  ['broken', /^\d+ outputs end with stop while their text breaks off/],
  ['filtered', /^\d+ outputs were stopped by a filter/],
  ['cut', /^\d+ of the outputs ran into the limit/],
  ['again', /^\d+ outputs are worth a second try/],
  ['kept', /^\d+ of the outputs can be kept/],
  ['longer', /^a kept output's ticket has /],
  ['label', /^the label of the bar of the tickets cut off /],
  ['half', /^the tickets of the outputs (kept|cut off) have .+ a half/],
  ['captions pace', /^the caption of the step /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these outputs cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [106, 106]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // An input drawn at an edge is traced as it is found here, its captions say what its outputs come to, it finishes
    // on the texts and boxes they give, and it keeps every text on the canvas and apart at the end of each step.
    assert.deepEqual(built, expectedOf(input), name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the outputs come to`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, input, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 21, 'twenty-one inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  const named = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, inputOf(entry)]));
  // JSON's 32.0 is the number 32: the same outputs as the lesson's.
  assert.deepEqual(buildTrace(named["the lesson's outputs with every number written with a decimal point"]), trace);
  // A count of tokens is written from 310 px: four digits end 14.8 px before the column of the ends of the texts at 350, and
  // five would end 8.5 px before it. Seven rows end at 264 px, and the text of an eighth would meet the line of what
  // shipped. The label of the bar of the tickets cut off ends at 870.2 px for 229 words on average and at 872.2 for
  // 230, past the margin at 872. The marks of the practice grow 0.5 s apart from 0.5 s for 0.4 s: three have grown at
  // 1.9 s, before the practice line rises in at 2.2 s, and a fourth would still be growing.
  assert.ok(BAR_X + BAR_W + 10 + 4 * 6.3 <= TAIL_X - 10 && BAR_X + BAR_W + 10 + 5 * 6.3 > TAIL_X - 10);
  assert.ok(rowY(6) + CHIP_H === 264 && rowY(7) + 13 + 0.22 * 10.5 > 296 - 0.78 * 10.5 && rowY(6) + 13 + 0.22 * 10.5 <= 296 - 0.78 * 10.5);
  const labelEnd = (mean) => WORDS_X + mean * WORD_PX + 8 + `${mean}: the outputs that were cut off`.length * 6.3;
  assert.ok(near(labelEnd(229), 870.2, 1e-6) && labelEnd(229) <= W - LEFT && near(labelEnd(230), 872.2, 1e-6) && labelEnd(230) > W - LEFT);
  assert.ok(0.5 + 2 * 0.5 + 0.4 <= 2.2 && 0.5 + 3 * 0.5 + 0.4 > 2.2);
  for (const name of ['a limit of 2', 'a limit of 9999', 'an id of a letter and 9', 'a key with an underscore', 'an empty value', 'a text that breaks off at a colon',
    'a text that breaks off after its first brace', 'a kept output with 23 tokens', 'a kept output with 1 token', 'a ticket of 2 ** 53 - 1 words',
    'a kept ticket one word shorter than the shortest cut off', 'tickets cut off of 229 words on average', 'tickets of 9 and 99 words on average',
    "the food delivery app's outputs", "the airline's outputs", "the airline's outputs with a limit of 9999",
    "the airline's outputs with a kept ticket of 228 words and two cut off of 229", "the food delivery app's outputs with kept tickets of 228 words and two cut off of 229"]) {
    assert.ok(drawn.includes(name), name);
  }
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through', () => {
  // The other limits leave a run exactly one output that broke off, one that a filter stopped and two that ran into
  // the limit, so two or three are kept, and the practice always names three ids and one. What a caption writes
  // besides the lesson's words is then a count of outputs, one digit each; ids of two characters; the limit, of at
  // most four digits; and the two means, of at most three digits each, as the label of the bar holds the tickets cut
  // off below 230 words on average and every kept ticket is shorter. With each at its widest, the captions would be
  // read at no more than 46.82 characters a second, the practice's the fastest, then the bias's at 39.55: the pace
  // refuses nothing the other limits let through.
  const ids = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'];
  const problems = [null, 'broken', 'length', null, 'filtered', null, 'length'];
  const widest = { limit: 9999, outputs: ids.map((id, index) => ({ id, problem: problems[index] })), kept: ['a1', 'a4', 'a6'], again: ['a2', 'a3', 'a7'], forGood: ['a5'],
    meanKept: '228', meanCut: '229' };
  const paces = Object.fromEntries(buildTimeline(widest).beats.map((beat) => [beat.kind, beat.caption.length / beat.duration]));
  const fastest = Object.keys(paces).reduce((best, kind) => (paces[kind] > paces[best] ? kind : best));
  assert.equal(fastest, 'practice');
  assert.ok(near(paces.practice, 46.82, 0.005) && near(paces.bias, 39.55, 0.005), `${paces.practice.toFixed(2)} and ${paces.bias.toFixed(2)} characters a second`);
  assert.ok(paces.practice < 60);
  const replays = [...further(), ...LIMIT_CASES.filter((entry) => entry.key === null).map((entry) => replayOf(inputOf(entry), null, entry.name))];
  for (const replay of replays) {
    const { trace: built } = replay;
    assert.ok(built.limit <= 9999 && built.outputs.length <= 7 && built.again.length === 3 && built.forGood.length === 1, replay.label);
    assert.ok(built.outputs.every((output) => output.id.length === 2) && Number(built.meanCut) < 230 && Number(built.meanKept) < 230, replay.label);
    for (const beat of replay.timeline.beats) assert.ok(beat.caption.length / beat.duration <= paces[beat.kind] + 1e-9, `${replay.label}, ${beat.kind}`);
  }
});
