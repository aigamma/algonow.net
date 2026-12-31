// The lesson animation must replay the real packing and citation check: its
// trace is compared with the fixture the Python suite derives from
// solution.py and practice_answer.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, answerLines, pack, numberedContext, cited, citedLists, unknownCitations, shippedLink, W, H } from '../scenarios/number-sources-and-check-citations/visuals/citedSourcesModel.js';
import { DROP, LEFT, HIT_Y, HIT_STEP, METER_X, METER_W, DOC_X, SOURCE_X, CONTEXT_Y, CONTEXT_STEP, ANSWER_Y, ANSWER_STEP, CITE_Y, CITE_STEP, CHAR, citationBox, shippedBox, listBox } from '../scenarios/number-sources-and-check-citations/visuals/citedSourcesModel.js';
import { near, frame, momentsOf } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/number-sources-and-check-citations/python/fixtures/hits.json');
const expected = read('../scenarios/number-sources-and-check-citations/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const byPattern = (answer) => [...answer.matchAll(/\[([0-9]+)\]/g)].map((match) => Number(match[1]));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const hits = [['a', 'one two three'], ['b', 'one two three four five six'], ['c', 'one two'], ['d', 'one']];
  assert.deepEqual([pack(hits, 6), pack(hits, 3), pack(hits, 2), pack([], 10)].map((kept) => kept.map(([doc]) => doc)), [['a', 'c', 'd'], ['a'], ['c'], []]);
  assert.throws(() => pack(data.hits, 7), /no passage fits into a budget of 7 words/);
  const [context, sources] = numberedContext(pack(data.hits, data.budget));
  assert.deepEqual([context.split('\n').length, [...sources]], [3, [[1, 'refunds-eu.md'], [2, 'refunds-calendar.md'], [3, 'cards.md']]]);
  // The numbers of the context are the numbers of the list, and each line holds the text of its source.
  const texts = new Map(data.hits);
  for (const line of context.split('\n')) {
    const [number] = cited(line);
    assert.equal(line, `[${number}] ${texts.get(sources.get(number))}`);
  }
  for (const answer of ['', 'no citation', '[1]', '[1][2]', '[12] and [3].', '[x]', '[]', '[ 3 ]', '[1, 2]', '[', ']', '][', '[[8]', '[9]]', '[1 [2]', 'a [5', '[5] [5] [2]', '[007]', '3] and [1]', data.answer]) {
    assert.deepEqual(cited(answer), byPattern(answer), answer);
  }
  assert.deepEqual([unknownCitations(data.answer, sources), unknownCitations('as said [9], [7], [9], and [1]', sources), unknownCitations('all good [1] [2] [3]', sources)], [[4], [7, 9], []]);
  assert.deepEqual(cited(data.answer).map((number) => shippedLink(number, data.hits)), ['refunds-eu.md', 'refunds-policy.md', 'refunds-calendar.md', 'refunds-us.md']);
  assert.deepEqual([citedLists(data.practice.answer), cited(data.practice.answer), citedLists('see [ 4 ,5 ] and [6,] and [7'), citedLists('[8, x] [1,2,3]')], [[1, 2, 3, 5], [3, 5], [4, 5], [1, 2, 3]]);
  assert.equal(data.hits.length, 5, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'pack', 'number', 'answer', 'shipped', 'list', 'count', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The retriever returns 5 hits, best first. The prompt has room for 32 words of context',
    'The second one has 32 words and does not fit beside the first, so it is skipped. The third fits, the fourth does not, and the fifth fits: 28 words in all',
    'The third hit is passage 2 of the prompt and the fifth hit is passage 3 of the prompt',
    'cites by number: 1, 2, and 3, and also 4, which no passage in the prompt has',
    "What shipped looked each number up among the retriever's 5 hits. Number 2 is the second hit there: the long passage that was skipped",
    '2 is refunds-calendar.md and 3 is cards.md. And 4 is in no list: it is reported, and gets no link',
    'In this answer, 3 of 4 links were wrong as shipped. On 1,000 random result lists, 500 of 2,572 numbers point at the wrong passage: 19.4%',
    'The answer of the practice cites 1, 2, 3, and 5, and the worked example finds only 3 and 5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the hits are tried in order, and the meter holds the words of the hits that were kept so far', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const tried = at.hits.map((hit) => hit.tried);
    for (let index = 1; index < tried.length; index += 1) assert.ok(tried[index - 1] >= tried[index], `in order at ${t}`);
    assert.equal(at.used, at.hits.filter((hit) => hit.fits && hit.tried === 1).reduce((sum, hit) => sum + hit.words, 0));
    assert.ok(at.used <= at.budget);
    if (tried.some((value) => value > 0)) assert.ok(at.hits.every((hit) => hit.shown === 1), `the five hits are listed before the first is tried at ${t}`);
    if (at.hits.some((hit) => hit.numbered > 0)) assert.ok(tried.every((value) => value === 1), `the numbers come after the packing at ${t}`);
    at.context.forEach((entry) => assert.equal(entry.alpha, at.hits.find((hit) => hit.number === entry.source.number).numbered, 'a line of the context appears with the number of its hit'));
  }
  const packed = beatOf('pack');
  const end = scene(packed.start + packed.duration - 0.01);
  assert.deepEqual([end.used, end.hits.map((hit) => hit.fits)], [28, [true, false, true, false, true]]);
  assert.deepEqual(scene(packed.start + 0.5 + 0.8 + 0.31).used, 10, 'after the second hit was tried the meter still holds the first one only');
});

test('the lookup that shipped is shown before the lookup in the list, citation by citation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    for (const key of ['asShipped', 'withList']) {
      const values = at.citations.map((entry) => entry[key]);
      for (let index = 1; index < values.length; index += 1) assert.ok(values[index - 1] >= values[index], `${key} goes row by row at ${t}`);
    }
    if (at.citations.some((entry) => entry.asShipped > 0)) assert.equal(at.answer.alpha, 1, `the answer is shown before its citations are looked up at ${t}`);
    if (at.citations.some((entry) => entry.withList > 0)) assert.ok(at.citations.every((entry) => entry.asShipped === 1), `the list comes after what shipped at ${t}`);
    if (at.answer.alpha > 0) assert.ok(at.context.every((entry) => entry.alpha === 1));
    if (at.count.alpha > 0) assert.ok(at.citations.every((entry) => entry.withList === 1));
    assert.ok(at.count.alpha >= at.count.measured);
  }
});

test('the final scene holds the hits, the context with its sources, the four citations, and the counts', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.hits.map((hit) => [hit.doc, hit.words, hit.before, hit.fits, hit.number, hit.shown, hit.tried, hit.numbered]),
    [['refunds-eu.md', 10, 0, true, 1, 1, 1, 1], ['refunds-policy.md', 32, 10, false, null, 1, 1, 0], ['refunds-calendar.md', 10, 10, true, 2, 1, 1, 1], ['refunds-us.md', 18, 20, false, null, 1, 1, 0], ['cards.md', 8, 20, true, 3, 1, 1, 1]]);
  assert.deepEqual(end.context.map((entry) => [entry.line.slice(0, 3), entry.source.doc, entry.alpha]), [['[1]', 'refunds-eu.md', 1], ['[2]', 'refunds-calendar.md', 1], ['[3]', 'cards.md', 1]]);
  assert.deepEqual(end.citations.map((entry) => [entry.number, entry.shipped, entry.right, entry.same, entry.asShipped, entry.withList]),
    [[1, 'refunds-eu.md', 'refunds-eu.md', true, 1, 1], [2, 'refunds-policy.md', 'refunds-calendar.md', false, 1, 1], [3, 'refunds-calendar.md', 'cards.md', false, 1, 1], [4, 'refunds-us.md', 'no such source', false, 1, 1]]);
  assert.deepEqual([end.count.wrong, end.count.random.wrong, end.count.random.numbers, end.count.random.percent, end.count.alpha, end.count.measured], [3, 500, 2572, '19.4', 1, 1]);
  assert.deepEqual([end.practice, end.practiceTrace], [1, { cited: [1, 2, 3, 5], worked: [3, 5], unknown: [5] }]);
  assert.deepEqual(answerLines(data.answer), ['A refund takes 5 working days in Europe [1]. Weekends do not count [2].', 'It goes to the card that paid [3], or to another card [4].']);
  assert.equal(answerLines(data.answer).join(' '), data.answer, 'the two lines are the whole answer');
});

test('every sampled moment is consistent: five hits, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.hits.length, at.context.length, at.citations.length], [5, 3, 4]);
    const values = [...at.hits.flatMap((hit) => [hit.shown, hit.tried, hit.numbered]), ...at.context.map((entry) => entry.alpha), at.answer.alpha,
      ...at.citations.flatMap((entry) => [entry.asShipped, entry.withList]), at.count.alpha, at.count.measured, at.practice, at.used / at.budget];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const COLOR = { ink: '#e9edf6', line: '#232c40', green: '#62d98a', amber: '#f0b94b', red: '#e2606c' };
const hitY = (index) => HIT_Y + index * HIT_STEP;
// How far along a box is between two boxes, when it is on the way between them; otherwise null.
function along(rect, from, to) {
  const p = Math.abs(to.y - from.y) > 1e-9 ? (rect.y - from.y) / (to.y - from.y) : (rect.x - from.x) / (to.x - from.x);
  const at = (key) => from[key] + (to[key] - from[key]) * p;
  return p > -1e-9 && p < 1 + 1e-9 && near(rect.x, at('x'), 1e-6) && near(rect.w, at('w'), 1e-6) && near(rect.h, at('h'), 1e-6) ? p : null;
}

test('the hits drop into the list one after another, and the frame of the meter grows to the budget', () => {
  const heights = trace.hits.map(() => []);
  const frames = [];
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = drawnAt(t);
    trace.hits.forEach((hit, index) => {
      const name = drawn.texts.find((entry) => entry.text === `hit ${index + 1}` && near(entry.x, LEFT));
      if (!name) return;
      assert.ok(name.y >= hitY(index) - DROP - 1e-9 && name.y <= hitY(index) + 1e-9, `hit ${index + 1} drops from just above its place`);
      assert.ok(drawn.texts.some((entry) => entry.text === hit.doc && near(entry.y, name.y)), `hit ${index + 1}: its document drops with it`);
      heights[index].push(name.y);
    });
    const meter = drawn.strokes.find((rect) => rect.color === COLOR.line && near(rect.x, METER_X + 0.5) && near(rect.y, 68.5));
    if (meter) { assert.ok(meter.w <= METER_W + 1e-9); frames.push(meter.w); }
  }
  heights.forEach((seen, index) => {
    seen.forEach((y, step) => step === 0 || assert.ok(y >= seen[step - 1] - 1e-9, `hit ${index + 1} only goes down`));
    assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && near(seen[seen.length - 1], hitY(index)), `hit ${index + 1} is seen dropping, and rests in its place`);
  });
  frames.forEach((width, step) => step === 0 || assert.ok(width >= frames[step - 1] - 1e-9, 'the frame only grows'));
  assert.ok(new Set(frames.map((width) => width.toFixed(1))).size >= 8 && near(frames[frames.length - 1], METER_W), 'the frame is seen growing to the width of the budget');
});

test('a cursor tries the hits in turn, and the meter fills by the words of a hit only while that hit is tried and kept', () => {
  const rows = [];
  let width = 0;
  for (const t of momentsOf(timeline, 'pack', 0.02)) {
    const now = scene(t);
    const drawn = drawnAt(t);
    const cursor = drawn.strokes.filter((rect) => rect.color === COLOR.ink && rect.w === 490 && rect.h === 18);
    assert.ok(cursor.length <= 1);
    if (cursor.length) {
      const row = (cursor[0].y + 13.5 - HIT_Y) / HIT_STEP;
      if (rows.length) assert.ok(row >= rows[rows.length - 1] - 1e-9, 'the cursor only goes down');
      now.hits.forEach((hit, index) => { if (hit.tried > 0 && hit.tried < 1) assert.ok(near(row, index), `the cursor stands on hit ${index + 1} while it is tried, at ${t.toFixed(2)}`); });
      rows.push(row);
    }
    const fill = drawn.rects.find((rect) => rect.color === COLOR.green && near(rect.x, METER_X) && near(rect.y, 68) && rect.h === 13);
    const filled = fill ? fill.w : 0;
    assert.ok(filled <= METER_W * now.used / trace.budget + METER_W * Math.max(0, ...now.hits.filter((hit) => hit.fits && hit.tried < 1).map((hit) => hit.words)) / trace.budget + 1e-9, 'never more than the hits kept, and the one being tried');
    if (filled > width + 1e-9) assert.ok(now.hits.some((hit) => hit.fits && hit.tried > 0 && hit.tried <= 1 && filled <= METER_W * (hit.before + hit.words) / trace.budget + 1e-9), `the meter grows only by a hit that is kept, at ${t.toFixed(2)}`);
    assert.ok(filled >= width - 1e-9, 'the meter only fills');
    width = filled;
  }
  assert.ok(new Set(rows.map((row) => row.toFixed(2))).size >= 12 && near(rows[rows.length - 1], trace.hits.length - 1), 'the cursor is seen going down to the last hit');
  assert.ok(near(width, METER_W * 28 / 32), 'the meter ends at 28 of 32 words');
  assert.equal(drawnAt(beatOf('number').start + 0.1).strokes.filter((rect) => rect.w === 490).length, 0, 'the cursor is gone once the packing is done');
});

test('each kept hit gets its number, and then its source travels from the list of hits to its place beside the context', () => {
  const seen = trace.sources.map(() => new Set());
  for (const t of momentsOf(timeline, 'number', 0.02)) {
    const drawn = drawnAt(t);
    trace.sources.forEach(({ number, doc }, index) => {
      const place = trace.hits.findIndex((hit) => hit.number === number);
      const from = [DOC_X, hitY(place)];
      const to = [SOURCE_X + `[${number}]  `.length * CHAR, CONTEXT_Y + index * CONTEXT_STEP];
      const moving = drawn.texts.filter((entry) => entry.text === doc && entry.color === COLOR.green);
      const landed = drawn.texts.find((entry) => entry.text === `[${number}]  ${doc}` && near(entry.x, SOURCE_X));
      for (const entry of moving) {
        const p = (entry.x - from[0]) / (to[0] - from[0]);
        assert.ok(p >= -1e-9 && p <= 1 + 1e-9 && near(entry.y, from[1] + (to[1] - from[1]) * p, 1e-6), `${doc} keeps to the straight way from its hit to its place, at ${t.toFixed(2)}`);
        assert.ok(drawn.texts.some((text) => text.text === `passage [${number}]` && text.alpha === 1), `${doc} leaves once its hit has its number`);
        assert.equal(landed, undefined, `${doc} is written in its place only when it arrives`);
        seen[index].add(entry.x.toFixed(1));
      }
      if (landed) assert.ok(near(landed.y, CONTEXT_Y + index * CONTEXT_STEP) && landed.alpha === 1);
    });
  }
  seen.forEach((places, index) => assert.ok(places.size >= 8, `source ${index + 1} is seen on its way, at ${places.size} places`));
});

test('the model writes its answer out, line after line, with a caret at the end of what is written', () => {
  const lines = answerLines(data.answer);
  const counts = new Set();
  for (const t of momentsOf(timeline, 'answer', 0.02)) {
    const drawn = drawnAt(t);
    const written = lines.map((line, index) => drawn.texts.find((entry) => near(entry.x, LEFT) && near(entry.y, ANSWER_Y + index * ANSWER_STEP)));
    written.forEach((entry, index) => {
      if (!entry) return;
      assert.ok(lines[index].startsWith(entry.text), `line ${index + 1} is written from its start`);
      if (index > 0) assert.equal(written[index - 1]?.text, lines[index - 1], 'a line is begun only once the one before it is written');
    });
    const carets = drawn.rects.filter((rect) => rect.color === COLOR.ink && rect.w === 2 && rect.h === 12);
    const total = written.reduce((sum, entry) => sum + (entry ? entry.text.length : 0), 0);
    if (total > 0 && total < lines.join('').length) {
      assert.equal(carets.length, 1, `a caret while the answer is written, at ${t.toFixed(2)}`);
      const index = written.findIndex((entry, place) => entry && entry.text.length < lines[place].length) >= 0 ? written.findIndex((entry, place) => entry && entry.text.length < lines[place].length) : written.filter(Boolean).length - 1;
      const at = written[index] ? written[index].text.length : 0;
      assert.ok(near(carets[0].x, LEFT + at * CHAR + 1, 1e-6) || near(carets[0].x, LEFT + 1, 1e-6), 'the caret stands at the end of what is written');
    } else assert.equal(carets.length, 0, 'no caret before or after');
    counts.add(total);
  }
  assert.ok(counts.size >= 30, `the answer is seen being written: ${counts.size} lengths`);
});

test('for each citation a box travels from its row to the entry it opens: a hit as shipped, a source of the prompt with the list, and an empty place for a number no passage has', () => {
  for (const [kind, color, target, key, written] of [['shipped', COLOR.amber, (entry) => shippedBox(entry, trace.hits), 'asShipped', (entry) => `as shipped: ${entry.shipped}`],
    ['list', COLOR.green, (entry) => listBox(entry), 'withList', (entry) => `with the list: ${entry.right}`]]) {
    const progress = trace.citations.map(() => new Set());
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const drawn = drawnAt(t);
      const boxes = drawn.strokes.filter((rect) => (rect.color === color || rect.color === COLOR.red) && rect.h >= 16.9 && rect.h <= 17.1);
      assert.ok(boxes.length <= 1, `one lookup at a time, at ${t.toFixed(2)}`);
      trace.citations.forEach((entry, index) => {
        const box = boxes.length ? along(boxes[0], citationBox(index), target(entry)) : null;
        const result = drawn.texts.find((text) => text.text === written(entry) && near(text.y, CITE_Y + index * CITE_STEP));
        if (box !== null) {
          progress[index].add(box.toFixed(2));
          if (boxes[0].color === COLOR.red) assert.ok(kind === 'list' && entry.right === 'no such source' && near(box, 1), `only a number in no list ends on an empty place, in red, at ${t.toFixed(2)}`);
          if (result && result.alpha > 0) assert.ok(near(box, 1), `[${entry.number}]: the result is written once the lookup has arrived`);
        }
      });
    }
    progress.forEach((seen, index) => assert.ok(seen.size >= 8 && seen.has('1.00'), `${kind}: the lookup of [${trace.citations[index].number}] is seen on its way, and arriving`));
  }
  const end = drawnAt(timeline.duration);
  assert.equal(end.strokes.filter((rect) => rect.h >= 16.9 && rect.h <= 17.1).length, 0, 'no lookup is left in the finished picture');
});

test('the counts and the practice line drop into place', () => {
  for (const [kind, start, y] of [['count', 'as shipped, 3 of 4 links', 422], ['count', '1,000 random result lists', 440], ['practice', 'practice:', 462]]) {
    const heights = [];
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const line = drawnAt(t).texts.find((entry) => entry.text.startsWith(start));
      if (line) { assert.ok(line.y <= y + 1e-9 && line.y >= y - DROP - 1e-9, `${start} drops from just above its place`); heights.push(line.y); }
    }
    heights.forEach((height, index) => index === 0 || assert.ok(height >= heights[index - 1] - 1e-9, `${start} only goes down`));
    assert.ok(new Set(heights.map((height) => height.toFixed(2))).size >= 5 && near(heights[heights.length - 1], y), `${start} is seen dropping, and rests in its place`);
  }
});

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): the docs of an API, where a budget of
// 30 words keeps the first, third and fourth hits, and the leave policy of a company, where a budget of 34 words keeps
// the first, second and fourth. Their traces (alternate-traces.json) are what the Python suite derives from the real
// functions. The tests below hold each to what the lesson's own hits are held to, against what is found here apart
// from the model: the hits a running total takes, the passages numbered in that order, every citation looked up both
// ways, the captions written from those, and every text in its place.
import { createHash } from 'node:crypto';
import { PREFIX } from '../scenarios/number-sources-and-check-citations/visuals/citedSourcesModel.js';

const alternateInputs = read('../scenarios/number-sources-and-check-citations/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/number-sources-and-check-citations/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's hits");
const FURTHER_LABELS = ["an API's docs", 'a leave policy'];
const further = () => alternateInputs.map((input, index) => replayOf(input, alternateTraces[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const DIM = '#9aa5bd';
const BG = '#0d1119';

// What an input comes to, found here apart from the model: the words of each hit, counted at its spaces; the hits a
// running total takes, each if it fits beside those taken before it; the passages numbered in that order; every
// citation in brackets looked up among the hits as shipped and among the passages with the list; and what the practice
// finds, every pair of brackets that holds numbers with commas between them, against the brackets that hold one number.
const linesOf = (answer) => {
  const sentences = answer.split('. ').map((sentence, index, all) => (index < all.length - 1 ? `${sentence}.` : sentence));
  const out = [sentences[0]];
  for (const sentence of sentences.slice(1)) {
    if (`${out.at(-1)} ${sentence}`.length <= 76) out[out.length - 1] += ` ${sentence}`;
    else out.push(sentence);
  }
  return out;
};
const studyOf = (input) => {
  const docs = input.hits.map(([doc]) => doc);
  const words = input.hits.map(([, text]) => text.split(' ').length);
  const taken = [];
  const before = [];
  let used = 0;
  words.forEach((count, index) => {
    before.push(used);
    if (used + count <= input.budget) { taken.push(index); used += count; }
  });
  const fits = docs.map((doc, index) => taken.includes(index));
  const sources = taken.map((index, k) => ({ number: k + 1, doc: docs[index] }));
  const citations = [...input.answer.matchAll(/\[([0-9]+)\]/g)].map((match) => Number(match[1])).map((number) => {
    const right = number <= taken.length ? docs[taken[number - 1]] : 'no such source';
    return { number, shipped: docs[number - 1], right, same: docs[number - 1] === right };
  });
  const found = [...input.practice.answer.matchAll(/\[([^[\]]*)\]/g)].map((match) => match[1].split(',').map((piece) => piece.trim()))
    .filter((pieces) => pieces.every((piece) => /^[0-9]+$/.test(piece))).flat().map(Number);
  const worked = [...input.practice.answer.matchAll(/\[([0-9]+)\]/g)].map((match) => Number(match[1]));
  return { docs, words, taken, before, used, fits, sources, citations, found, worked, lines: linesOf(input.answer),
    context: taken.map((index, k) => `[${k + 1}] ${input.hits[index][1]}`) };
};
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth'];
const listOf = (parts) => (parts.length > 2 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}` : parts.join(' and '));
const grouped = (count) => count.toLocaleString('en-US');
const titled = (text) => `${text[0].toUpperCase()}${text.slice(1)}`;
const percentOf = ({ wrong, numbers }) => (100 * wrong / numbers).toFixed(1);
// The eight captions, written here from what the input comes to.
const captionsFor = (input) => {
  const s = studyOf(input);
  const skip = s.fits.indexOf(false);
  const fates = listOf(s.fits.slice(skip + 1).map((fits, k) => `the ${ORDINALS[skip + 1 + k]} ${fits ? 'fits' : 'does not'}`));
  const moved = listOf(s.taken.flatMap((index, k) => (index === k ? [] : [`the ${ORDINALS[index]} hit is passage ${k + 1} of the prompt`])));
  const numbers = s.citations.map((entry) => entry.number);
  const first = s.citations.find((entry) => !entry.same).number;
  return [
    `The retriever returns 5 hits, best first. The prompt has room for ${input.budget} words of context.`,
    `Take each hit if it still fits. The ${ORDINALS[skip]} one has ${s.words[skip]} words and does not fit beside ${['', 'the first', 'the first two'][skip]}, so it is skipped. ${titled(fates)}: ${s.used} words in all.`,
    `One loop numbers the passages that were kept, and writes down the source behind each number. ${titled(moved)}.`,
    `The model answers, and cites by number: ${listOf(numbers.slice(0, -1).map(String))}, and also ${numbers.at(-1)}, which no passage in the prompt has.`,
    `What shipped looked each number up among the retriever's 5 hits. Number ${first} is the ${ORDINALS[first - 1]} hit there: the long passage that was skipped, which the model never saw.`,
    `Looked up in the list that was built with the prompt, ${listOf(s.sources.slice(1).map((entry) => `${entry.number} is ${entry.doc}`))}. And ${numbers.at(-1)} is in no list: it is reported, and gets no link.`,
    `In this answer, ${s.citations.filter((entry) => !entry.same).length} of ${numbers.length} links were wrong as shipped. On ${grouped(input.random.lists)} random result lists, ${grouped(input.random.wrong)} of ${grouped(input.random.numbers)} numbers point at the wrong passage: ${percentOf(input.random)}%.`,
    `Practice variation: read a pair of brackets that holds several numbers. The answer of the practice cites ${listOf(s.found.map(String))}, and the worked example finds only ${listOf(s.worked.map(String))}.`,
  ];
};
const verdictOf = (entry) => (entry.same ? 'the same' : (entry.right === 'no such source' ? 'a link to a passage that is not in the prompt' : 'a link to the wrong passage'));
const practiceLine = (s) => `practice: read [1, 2] as two citations. Then an answer cites ${s.found.join(', ')}, where the worked example finds ${s.worked.join(', ')}`;
const randomLine = (random) => `${grouped(random.lists)} random result lists: as shipped, ${grouped(random.wrong)} of ${grouped(random.numbers)} numbers point at the wrong passage (${percentOf(random)}%)`;
// Every text of the finished picture, written here from what the input comes to: what it says, where it stands, its color.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const out = [['one list gives the prompt its numbers and the page its links', LEFT, 36, COLOR.ink], ["the retriever's hits, best first", LEFT, 60, DIM],
    [`words of context: ${s.used} of ${input.budget}`, METER_X, 60, DIM]];
  s.docs.forEach((doc, index) => {
    const y = hitY(index);
    const sum = `${s.before[index]} + ${s.words[index]} = ${s.before[index] + s.words[index]}`;
    out.push([`hit ${index + 1}`, LEFT, y, DIM], [doc, DOC_X, y, COLOR.ink], [`${s.words[index]} words`, 222, y, DIM],
      s.fits[index] ? [`${sum}: fits`, 300, y, COLOR.green] : [`${sum}, over ${input.budget}: skipped`, 300, y, COLOR.red]);
    if (s.fits[index]) out.push([`passage [${s.taken.indexOf(index) + 1}]`, SOURCE_X, y, COLOR.green]);
  });
  out.push(['the context in the prompt', LEFT, 190, DIM], ['the source behind each number', SOURCE_X, 190, DIM]);
  s.context.forEach((line, k) => out.push([line, LEFT, CONTEXT_Y + k * CONTEXT_STEP, COLOR.ink], [`[${k + 1}]  ${s.sources[k].doc}`, SOURCE_X, CONTEXT_Y + k * CONTEXT_STEP, COLOR.green]));
  out.push(['the answer of the model', LEFT, 274, DIM], ...s.lines.map((line, k) => [line, LEFT, ANSWER_Y + k * ANSWER_STEP, COLOR.ink]));
  s.citations.forEach((entry, k) => {
    const y = CITE_Y + k * CITE_STEP;
    out.push([`[${entry.number}]`, LEFT, y, COLOR.ink], [`as shipped: ${entry.shipped}`, 70, y, COLOR.amber], [`with the list: ${entry.right}`, 320, y, COLOR.green],
      [verdictOf(entry), 580, y, entry.same ? DIM : COLOR.red]);
  });
  out.push([`as shipped, ${s.citations.filter((entry) => !entry.same).length} of ${s.citations.length} links in this answer open something the citation does not stand for`, LEFT, 422, COLOR.amber],
    [randomLine(input.random), LEFT, 440, COLOR.ink], [practiceLine(s), LEFT, 462, COLOR.amber]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.filter((item) => item.alpha > 0).map((item) => [item.text, item.x, item.y, item.color]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color]) => [text, color]), want.map(([text, , , color]) => [text, color]), `${what}: the texts and their colors`);
  got.forEach(([text, x, y], index) => assert.ok(near(x, want[index][1], 1e-6) && near(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
  assert.ok(drawn.every((item) => item.alpha === 1), `${what}: every text is drawn solid`);
};
// The boxes and lines of the finished picture: the background, the meter filled to the words of the prompt, and its frame.
const sameShapes = (drawn, input, what) => {
  const { used } = studyOf(input);
  assert.deepEqual(drawn.rects.map((item) => [item.x, item.y, item.h, item.color, item.alpha]), [[0, 0, H, BG, 1], [METER_X, 68, 13, COLOR.green, 1]], `${what}: the background and the meter`);
  assert.ok(near(drawn.rects[0].w, W) && near(drawn.rects[1].w, METER_W * used / input.budget, 1e-9), `${what}: the meter holds ${used} of ${input.budget} words`);
  assert.deepEqual(drawn.strokes.map((item) => [item.x, item.y, item.w, item.h, item.color, item.alpha]), [[METER_X + 0.5, 68.5, METER_W, 12, COLOR.line, 1]], `${what}: only the frame of the meter`);
  assert.equal(drawn.paths.length, 0, what);
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, inside the margin at 872 px, and no two touch;
// the rows of the hits keep inside the frame of the cursor, which ends at 512.5 px, but for the passage number beside them.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
    const still = drawn.texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box) && box.right <= 872 + 1e-9, `${what}, end of ${beat.kind}: "${box.text}" on the canvas, inside the margin`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    for (const item of drawn.texts.filter((entry) => entry.y >= HIT_Y - 1e-9 && entry.y <= hitY(4) + 1e-9 && entry.x < SOURCE_X)) {
      assert.ok(boxOf(item).right <= LEFT - 5.5 + 490 - 4, `${what}, end of ${beat.kind}: "${item.text}" ends inside the frame of the cursor`);
    }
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
// What the captions claim of an input, held to what it comes to: the first hit fits; the first hit skipped has the
// most words of the five, and a later hit fits, so it becomes a passage of another number; the last citation is the
// only number that no passage has, and as shipped it opens a hit that was skipped; the first citation that shipped
// wrong opens the first hit skipped; and the worked example finds only part of what the practice cites.
const claimsHold = (input, built, label) => {
  const s = studyOf(input);
  const skip = s.fits.indexOf(false);
  assert.ok(s.fits[0] && skip > 0, `${label}: the first hit fits, and a later one does not`);
  assert.ok(s.words.every((count, index) => index === skip || count < s.words[skip]), `${label}: the first hit skipped is the longest`);
  assert.ok(s.fits.slice(skip + 1).some(Boolean), `${label}: a later hit fits`);
  const numbers = s.citations.map((entry) => entry.number);
  assert.ok(numbers.slice(0, -1).every((number) => number <= s.taken.length) && numbers.at(-1) > s.taken.length, `${label}: only the last citation has no passage`);
  assert.ok(!s.fits[numbers.at(-1) - 1], `${label}: as shipped, the last citation opens a hit that was skipped`);
  assert.equal(s.citations.find((entry) => !entry.same).number, skip + 1, `${label}: the first that shipped wrong opens the first hit skipped`);
  assert.ok(s.worked.length > 0 && s.worked.length < s.found.length, `${label}: the worked example finds only part`);
  assert.deepEqual(built.unknown, [numbers.at(-1)], label);
};

const PUBLISHED = [
  "The retriever returns 5 hits, best first. The prompt has room for 32 words of context.",
  "Take each hit if it still fits. The second one has 32 words and does not fit beside the first, so it is skipped. The third fits, the fourth does not, and the fifth fits: 28 words in all.",
  "One loop numbers the passages that were kept, and writes down the source behind each number. The third hit is passage 2 of the prompt and the fifth hit is passage 3 of the prompt.",
  "The model answers, and cites by number: 1, 2, and 3, and also 4, which no passage in the prompt has.",
  "What shipped looked each number up among the retriever's 5 hits. Number 2 is the second hit there: the long passage that was skipped, which the model never saw.",
  "Looked up in the list that was built with the prompt, 2 is refunds-calendar.md and 3 is cards.md. And 4 is in no list: it is reported, and gets no link.",
  "In this answer, 3 of 4 links were wrong as shipped. On 1,000 random result lists, 500 of 2,572 numbers point at the wrong passage: 19.4%.",
  "Practice variation: read a pair of brackets that holds several numbers. The answer of the practice cites 1, 2, 3, and 5, and the worked example finds only 3 and 5.",
];
const PUBLISHED_TEXTS = [
  ["one list gives the prompt its numbers and the page its links",28,36,"#e9edf6"],
  ["the retriever's hits, best first",28,60,"#9aa5bd"],
  ["hit 1",28,80,"#9aa5bd"],
  ["refunds-eu.md",80,80,"#e9edf6"],
  ["10 words",222,80,"#9aa5bd"],
  ["0 + 10 = 10: fits",300,80,"#62d98a"],
  ["passage [1]",520,80,"#62d98a"],
  ["hit 2",28,99,"#9aa5bd"],
  ["refunds-policy.md",80,99,"#e9edf6"],
  ["32 words",222,99,"#9aa5bd"],
  ["10 + 32 = 42, over 32: skipped",300,99,"#e2606c"],
  ["hit 3",28,118,"#9aa5bd"],
  ["refunds-calendar.md",80,118,"#e9edf6"],
  ["10 words",222,118,"#9aa5bd"],
  ["10 + 10 = 20: fits",300,118,"#62d98a"],
  ["passage [2]",520,118,"#62d98a"],
  ["hit 4",28,137,"#9aa5bd"],
  ["refunds-us.md",80,137,"#e9edf6"],
  ["18 words",222,137,"#9aa5bd"],
  ["20 + 18 = 38, over 32: skipped",300,137,"#e2606c"],
  ["hit 5",28,156,"#9aa5bd"],
  ["cards.md",80,156,"#e9edf6"],
  ["8 words",222,156,"#9aa5bd"],
  ["20 + 8 = 28: fits",300,156,"#62d98a"],
  ["passage [3]",520,156,"#62d98a"],
  ["words of context: 28 of 32",660,60,"#9aa5bd"],
  ["the context in the prompt",28,190,"#9aa5bd"],
  ["the source behind each number",520,190,"#9aa5bd"],
  ["[1] Refunds in Europe reach your card within 5 working days.",28,208,"#e9edf6"],
  ["[1]  refunds-eu.md",520,208,"#62d98a"],
  ["[2] Weekends and public holidays do not count as working days.",28,225,"#e9edf6"],
  ["[2]  refunds-calendar.md",520,225,"#62d98a"],
  ["[3] A refund goes to the card that paid.",28,242,"#e9edf6"],
  ["[3]  cards.md",520,242,"#62d98a"],
  ["the answer of the model",28,274,"#9aa5bd"],
  ["A refund takes 5 working days in Europe [1]. Weekends do not count [2].",28,291,"#e9edf6"],
  ["It goes to the card that paid [3], or to another card [4].",28,307,"#e9edf6"],
  ["[1]",28,344,"#e9edf6"],
  ["as shipped: refunds-eu.md",70,344,"#f0b94b"],
  ["with the list: refunds-eu.md",320,344,"#62d98a"],
  ["the same",580,344,"#9aa5bd"],
  ["[2]",28,361,"#e9edf6"],
  ["as shipped: refunds-policy.md",70,361,"#f0b94b"],
  ["with the list: refunds-calendar.md",320,361,"#62d98a"],
  ["a link to the wrong passage",580,361,"#e2606c"],
  ["[3]",28,378,"#e9edf6"],
  ["as shipped: refunds-calendar.md",70,378,"#f0b94b"],
  ["with the list: cards.md",320,378,"#62d98a"],
  ["a link to the wrong passage",580,378,"#e2606c"],
  ["[4]",28,395,"#e9edf6"],
  ["as shipped: refunds-us.md",70,395,"#f0b94b"],
  ["with the list: no such source",320,395,"#62d98a"],
  ["a link to a passage that is not in the prompt",580,395,"#e2606c"],
  ["as shipped, 3 of 4 links in this answer open something the citation does not stand for",28,422,"#f0b94b"],
  ["1,000 random result lists: as shipped, 500 of 2,572 numbers point at the wrong passage (19.4%)",28,440,"#e9edf6"],
  ["practice: read [1, 2] as two citations. Then an answer cites 1, 2, 3, 5, where the worked example finds 3, 5",28,462,"#f0b94b"],
];
const PUBLISHED_DIGEST = 'dab3cc2e943cb1ebd8759687b6b6be5e38e7b0696660f7614676e398f22f440d';
const FURTHER_CAPTIONS = [
  [
    "The retriever returns 5 hits, best first. The prompt has room for 30 words of context.",
    "Take each hit if it still fits. The second one has 28 words and does not fit beside the first, so it is skipped. The third fits, the fourth fits, and the fifth does not: 26 words in all.",
    "One loop numbers the passages that were kept, and writes down the source behind each number. The third hit is passage 2 of the prompt and the fourth hit is passage 3 of the prompt.",
    "The model answers, and cites by number: 1, 2, and 3, and also 5, which no passage in the prompt has.",
    "What shipped looked each number up among the retriever's 5 hits. Number 2 is the second hit there: the long passage that was skipped, which the model never saw.",
    "Looked up in the list that was built with the prompt, 2 is errors.md and 3 is retry-after.md. And 5 is in no list: it is reported, and gets no link.",
    "In this answer, 3 of 4 links were wrong as shipped. On 2,000 random result lists, 968 of 5,181 numbers point at the wrong passage: 18.7%.",
    "Practice variation: read a pair of brackets that holds several numbers. The answer of the practice cites 1, 3, 2, and 4, and the worked example finds only 2 and 4.",
  ],
  [
    "The retriever returns 5 hits, best first. The prompt has room for 34 words of context.",
    "Take each hit if it still fits. The third one has 26 words and does not fit beside the first two, so it is skipped. The fourth fits and the fifth does not: 29 words in all.",
    "One loop numbers the passages that were kept, and writes down the source behind each number. The fourth hit is passage 3 of the prompt.",
    "The model answers, and cites by number: 2, 1, and 3, and also 5, which no passage in the prompt has.",
    "What shipped looked each number up among the retriever's 5 hits. Number 3 is the third hit there: the long passage that was skipped, which the model never saw.",
    "Looked up in the list that was built with the prompt, 2 is leave-start.md and 3 is leave-pay.md. And 5 is in no list: it is reported, and gets no link.",
    "In this answer, 2 of 4 links were wrong as shipped. On 500 random result lists, 254 of 1,280 numbers point at the wrong passage: 19.8%.",
    "Practice variation: read a pair of brackets that holds several numbers. The answer of the practice cites 1, 3, 2, 4, and 6, and the worked example finds only 2.",
  ],
];
const REFUSALS = {
  "null in place of the input":
    "the input holds exactly hits, budget, answer, practice, random",
  "a list in place of the input":
    "the input holds exactly hits, budget, answer, practice, random",
  "the input without its counts":
    "the input holds exactly hits, budget, answer, practice, random",
  "the input with a note beside its five parts":
    "the input holds exactly hits, budget, answer, practice, random",
  "the input with a note in place of its counts":
    "the input holds exactly hits, budget, answer, practice, random",
  "four hits":
    "the hits are 5 pairs of a document and its text: the packing tries a hit every 0.8 s, and its cursor leaves after the fifth",
  "six hits":
    "the hits are 5 pairs of a document and its text: the packing tries a hit every 0.8 s, and its cursor leaves after the fifth",
  "a hit of three parts":
    "the hits are 5 pairs of a document and its text: the packing tries a hit every 0.8 s, and its cursor leaves after the fifth",
  "a hit whose text is a number":
    "the hits are 5 pairs of a document and its text: the packing tries a hit every 0.8 s, and its cursor leaves after the fifth",
  "null in place of a hit":
    "the hits are 5 pairs of a document and its text: the packing tries a hit every 0.8 s, and its cursor leaves after the fifth",
  "null in place of the hits":
    "the hits are 5 pairs of a document and its text: the packing tries a hit every 0.8 s, and its cursor leaves after the fifth",
  "a hit as an object":
    "the hits are 5 pairs of a document and its text: the packing tries a hit every 0.8 s, and its cursor leaves after the fifth",
  "a document of 22 characters":
    "a hit comes from \"refunds-policy-2026.md\": a document is named with small letters, digits and . _ -, from a letter or a digit, in at most 21 characters, so that it ends before its word count",
  "a document named with a capital letter":
    "a hit comes from \"Refunds-eu.md\": a document is named with small letters, digits and . _ -, from a letter or a digit, in at most 21 characters, so that it ends before its word count",
  "a document named with a space":
    "a hit comes from \"cards .md\": a document is named with small letters, digits and . _ -, from a letter or a digit, in at most 21 characters, so that it ends before its word count",
  "a document named from a dot":
    "a hit comes from \".refunds-calendar.md\": a document is named with small letters, digits and . _ -, from a letter or a digit, in at most 21 characters, so that it ends before its word count",
  "a document named from a dash":
    "a hit comes from \"-refunds-us.md\": a document is named with small letters, digits and . _ -, from a letter or a digit, in at most 21 characters, so that it ends before its word count",
  "a document with an empty name":
    "a hit comes from \"\": a document is named with small letters, digits and . _ -, from a letter or a digit, in at most 21 characters, so that it ends before its word count",
  "a document named no such source":
    "a hit comes from \"no such source\": a document is named with small letters, digits and . _ -, from a letter or a digit, in at most 21 characters, so that it ends before its word count",
  "a document named with a slash":
    "a hit comes from \"eu/refunds.md\": a document is named with small letters, digits and . _ -, from a letter or a digit, in at most 21 characters, so that it ends before its word count",
  "two hits from one document":
    "two hits come from one document: the figure finds the number of a hit by its document",
  "a text with two spaces":
    "the text of refunds-eu.md is \"Refunds in  Europe reach your card within 5 working days.\": words of printable ASCII one space apart, which both languages count alike",
  "a text with a tab":
    "the text of refunds-eu.md is \"Refunds in\\tEurope reach your card within 5 working days.\": words of printable ASCII one space apart, which both languages count alike",
  "a text with a line break":
    "the text of cards.md is \"A refund goes to the card\\nthat paid.\": words of printable ASCII one space apart, which both languages count alike",
  "a text with a letter outside ASCII":
    "the text of refunds-eu.md is \"Refunds in Europe reach your card within 5 working days, café or not.\": words of printable ASCII one space apart, which both languages count alike",
  "a text with a unit separator between two words":
    "the text of refunds-policy.md is \"A refund\\u001fis possible within 30 days of a charge.\": words of printable ASCII one space apart, which both languages count alike",
  "a text with a space at its end":
    "the text of cards.md is \"A refund goes to the card that paid. \": words of printable ASCII one space apart, which both languages count alike",
  "an empty text":
    "the text of refunds-us.md is \"\": words of printable ASCII one space apart, which both languages count alike",
  "a skipped hit of 100 words":
    "refunds-policy.md has 100 words: at most 99, so that the sum of a skipped hit ends inside the frame of the cursor",
  "a budget of 100 words":
    "the budget is 100: a whole number of words from 1 to 99, so that the sum of a skipped hit ends inside the frame of the cursor",
  "a budget of 0 words":
    "the budget is 0: a whole number of words from 1 to 99, so that the sum of a skipped hit ends inside the frame of the cursor",
  "a budget of 31.5 words":
    "the budget is 31.5: a whole number of words from 1 to 99, so that the sum of a skipped hit ends inside the frame of the cursor",
  "a budget of true":
    "the budget is true: a whole number of words from 1 to 99, so that the sum of a skipped hit ends inside the frame of the cursor",
  "a budget written as text":
    "the budget is \"32\": a whole number of words from 1 to 99, so that the sum of a skipped hit ends inside the frame of the cursor",
  "null in place of the budget":
    "the budget is null: a whole number of words from 1 to 99, so that the sum of a skipped hit ends inside the frame of the cursor",
  "a budget of 9 words, under the 10 of the first hit":
    "the first hit has 10 words, over the budget of 9: the captions say a later hit does not fit beside the first",
  "a budget of 1 word":
    "the first hit has 10 words, over the budget of 1: the captions say a later hit does not fit beside the first",
  "a budget of 78 words, which every hit fits":
    "every hit fits into 78 words: the captions name the first that does not",
  "a budget of 77 words, which only the fifth hit does not fit":
    "no hit after the fifth, the first one skipped, fits: the captions name a hit that becomes a passage of another number",
  "a budget of 10 words, which only the first hit fits":
    "no hit after the second, the first one skipped, fits: the captions name a hit that becomes a passage of another number",
  "a line of the context of 76 characters":
    "a line of the context has 76 characters: at most 75, so that it ends before the sources at 520 px",
  "null in place of the answer":
    "the answer is null: words of printable ASCII one space apart, which both languages read alike",
  "an answer with two spaces":
    "the answer is \"A refund takes 5 working days in Europe [1].  Weekends do not count [2]. It goes to another card [4].\": words of printable ASCII one space apart, which both languages read alike",
  "an answer that cites a digit of another script":
    "the answer is \"A refund takes 5 working days in Europe [1]. Weekends do not count [٣]. It goes to another card [4].\": words of printable ASCII one space apart, which both languages read alike",
  "an empty answer":
    "the answer is \"\": words of printable ASCII one space apart, which both languages read alike",
  "an answer of 181 characters":
    "the answer has 181 characters: at most 180, so that it is typed out by 3.9 s of its step",
  "a line of the answer of 131 characters":
    "a line of the answer has 131 characters: at most 130, so that it ends inside the margin",
  "an answer on four lines":
    "the answer takes 4 lines: at most 3, as a fourth would run into the first citation",
  "an answer that cites one number":
    "the answer cites 1 numbers: from 2 to 4, as the captions name the last apart from one or more before it, and a fifth row would run into the counts",
  "an answer that cites five numbers":
    "the answer cites 5 numbers: from 2 to 4, as the captions name the last apart from one or more before it, and a fifth row would run into the counts",
  "an answer with no citation":
    "the answer cites 0 numbers: from 2 to 4, as the captions name the last apart from one or more before it, and a fifth row would run into the counts",
  "a citation of 0":
    "the answer cites 0: what shipped looks a number up among the 5 hits",
  "a citation of 6":
    "the answer cites 6: what shipped looks a number up among the 5 hits",
  "a citation of 100000000000000000000":
    "the answer cites 100000000000000000000: what shipped looks a number up among the 5 hits",
  "an answer whose last citation has a passage":
    "the last citation, 3, has a passage: the captions call it the one that no passage has",
  "an answer that cites 4 first and 1 last":
    "the last citation, 1, has a passage: the captions call it the one that no passage has",
  "a last citation of 5, whose hit is in the prompt":
    "the last citation, 5, opens as shipped a hit that is in the prompt: the figure calls it a link to a passage that is not",
  "a citation that no passage has, before the last":
    "the answer cites 4 before its last citation: the captions say that only the last has no passage",
  "the first citation that shipped wrong opens the third hit":
    "the first citation that shipped wrong, 3, opens the third hit: the captions call it the long passage that was skipped, the second",
  "the only citation that shipped wrong is the last":
    "the first citation that shipped wrong, 4, opens the fourth hit: the captions call it the long passage that was skipped, the second",
  "a skipped hit of 32 words, as long as the long one":
    "the second hit, the first one skipped, has 32 words, and another hit as many or more: the captions call it the long passage",
  "the practice without its sources":
    "the practice holds exactly an answer and its sources",
  "the practice with a note":
    "the practice holds exactly an answer and its sources",
  "null in place of the practice":
    "the practice holds exactly an answer and its sources",
  "a practice answer with two spaces":
    "the answer of the practice is \"See [1, 2]  and [3].\": words of printable ASCII one space apart, which both languages read alike",
  "null in place of the practice answer":
    "the answer of the practice is null: words of printable ASCII one space apart, which both languages read alike",
  "the sources of the practice numbered as the retriever's hits":
    "the sources of the practice are {\"1\":\"refunds-eu.md\",\"2\":\"refunds-policy.md\",\"3\":\"refunds-calendar.md\"}: the list that the prompt was numbered with",
  "the sources of the practice with a fourth":
    "the sources of the practice are {\"1\":\"refunds-eu.md\",\"2\":\"refunds-calendar.md\",\"3\":\"cards.md\",\"4\":\"refunds-us.md\"}: the list that the prompt was numbered with",
  "the sources of the practice numbered from 0":
    "the sources of the practice are {\"0\":\"refunds-eu.md\",\"1\":\"refunds-calendar.md\",\"2\":\"cards.md\"}: the list that the prompt was numbered with",
  "the sources of the practice as a list":
    "the sources of the practice are [\"refunds-eu.md\",\"refunds-calendar.md\",\"cards.md\"]: the list that the prompt was numbered with",
  "the sources of the practice keyed 01":
    "the sources of the practice are {\"2\":\"refunds-calendar.md\",\"3\":\"cards.md\",\"01\":\"refunds-eu.md\"}: the list that the prompt was numbered with",
  "the sources of the practice without the third":
    "the sources of the practice are {\"1\":\"refunds-eu.md\",\"2\":\"refunds-calendar.md\"}: the list that the prompt was numbered with",
  "a practice that cites 9007199254740992":
    "the practice cites 9007199254740992: at most 9007199254740991, a number that JavaScript holds exactly",
  "a practice answer where the worked example finds nothing":
    "the worked example finds no citation in the answer of the practice: the captions name what it finds",
  "a practice answer where both find the same":
    "the practice finds no more than the worked example: the captions say that the worked example finds only part",
  "a line of the practice of 131 characters":
    "the line of the practice has 131 characters: at most 130, inside the margin",
  "the counts without empty":
    "the counts of the random lists are {\"lists\":1000,\"prompts\":994,\"withWrong\":407,\"numbers\":2572,\"wrong\":500}: lists, prompts, withWrong, numbers, wrong, empty, each a whole number from 0 to 999999",
  "the counts with a note":
    "the counts of the random lists are {\"lists\":1000,\"prompts\":994,\"withWrong\":407,\"numbers\":2572,\"wrong\":500,\"empty\":6,\"note\":1}: lists, prompts, withWrong, numbers, wrong, empty, each a whole number from 0 to 999999",
  "null in place of the counts":
    "the counts of the random lists are null: lists, prompts, withWrong, numbers, wrong, empty, each a whole number from 0 to 999999",
  "a count of -1":
    "the counts of the random lists are {\"lists\":1000,\"prompts\":994,\"withWrong\":407,\"numbers\":2572,\"wrong\":500,\"empty\":-1}: lists, prompts, withWrong, numbers, wrong, empty, each a whole number from 0 to 999999",
  "a count of 994.5":
    "the counts of the random lists are {\"lists\":1000,\"prompts\":994.5,\"withWrong\":407,\"numbers\":2572,\"wrong\":500,\"empty\":6}: lists, prompts, withWrong, numbers, wrong, empty, each a whole number from 0 to 999999",
  "a count of 1,000,000":
    "the counts of the random lists are {\"lists\":1000000,\"prompts\":1000000,\"withWrong\":0,\"numbers\":1000000,\"wrong\":0,\"empty\":0}: lists, prompts, withWrong, numbers, wrong, empty, each a whole number from 0 to 999999",
  "a count of true":
    "the counts of the random lists are {\"lists\":1000,\"prompts\":994,\"withWrong\":407,\"numbers\":2572,\"wrong\":500,\"empty\":true}: lists, prompts, withWrong, numbers, wrong, empty, each a whole number from 0 to 999999",
  "a count written as text":
    "the counts of the random lists are {\"lists\":1000,\"prompts\":994,\"withWrong\":407,\"numbers\":2572,\"wrong\":\"500\",\"empty\":6}: lists, prompts, withWrong, numbers, wrong, empty, each a whole number from 0 to 999999",
  "1,001 lists, of 994 prompts and 6 empty":
    "1001 random lists are not the 994 that made a prompt and the 6 that did not",
  "999 lists, of 994 prompts and 6 empty":
    "999 random lists are not the 994 that made a prompt and the 6 that did not",
  "no list made a prompt":
    "no random list made a prompt: the counts need one",
  "994 prompts with 993 numbers":
    "994 prompts hold 993 numbers: every prompt numbers a passage",
  "995 prompts with a wrong link, of 994":
    "995 prompts with a wrong link, of 994",
  "407 prompts with a wrong link and 406 wrong numbers":
    "407 prompts with a wrong link hold 406 wrong numbers",
  "2,573 of 2,572 numbers wrong":
    "2573 of 2572 numbers point at the wrong passage: more than there are",
  "1 of 400 numbers wrong, 0.25%, exactly halfway":
    "1 of 400 numbers is 0.25%, exactly halfway at one decimal, which JavaScript rounds up and Python to the even digit",
  "73 of 400 numbers wrong, 18.25%":
    "73 of 400 numbers is 18.25%, exactly halfway at one decimal, which JavaScript rounds up and Python to the even digit",
  "3 of 400 numbers wrong, 0.75%, exactly halfway":
    "3 of 400 numbers is 0.75%, exactly halfway at one decimal, which JavaScript rounds up and Python to the even digit",
};

test('the further inputs replay what the Python solution traces, and every hit, passage, citation and count is what the input comes to', () => {
  assert.equal(alternateInputs.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { trace: built, data: input, label } = replay;
    assert.deepEqual(built, replay.stored, `${label}: the trace is the Python suite's`);
    const s = studyOf(input);
    assert.deepEqual(built.hits.map((hit) => [hit.doc, hit.text, hit.words, hit.before, hit.fits, hit.number]),
      input.hits.map(([doc, text], index) => [doc, text, s.words[index], s.before[index], s.fits[index], s.fits[index] ? s.taken.indexOf(index) + 1 : null]), `${label}: the hits`);
    assert.deepEqual([built.budget, built.used, built.context, built.sources, built.answer], [input.budget, s.used, s.context, s.sources, input.answer], `${label}: the prompt`);
    assert.deepEqual(built.citations, s.citations, `${label}: every citation, looked up both ways`);
    assert.deepEqual([built.wrong, built.unknown], [s.citations.filter((entry) => !entry.same).length, [...new Set(s.citations.map((entry) => entry.number))].filter((number) => number > s.taken.length).sort((a, b) => a - b)], label);
    assert.deepEqual(built.random, { ...input.random, percent: percentOf(input.random) }, label);
    const listed = new Set(Object.keys(input.practice.sources).map(Number));
    assert.deepEqual(built.practice, { cited: s.found, worked: s.worked, unknown: [...new Set(s.found)].filter((number) => !listed.has(number)).sort((a, b) => a - b) }, label);
    assert.deepEqual(Object.entries(input.practice.sources).sort(), s.sources.map((entry) => [String(entry.number), entry.doc]).sort(), `${label}: the practice has the list of the prompt`);
    // The counts on the random result lists are one measurement: every list made a prompt or none, every prompt
    // numbers a passage, and a prompt with a wrong link holds a wrong number.
    const { lists, prompts, withWrong, numbers, wrong, empty } = input.random;
    assert.ok(lists === prompts + empty && prompts <= numbers && withWrong <= prompts && withWrong <= wrong && wrong <= numbers, label);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another set of hits than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ trace: built }) => [built.hits.map((hit) => hit.doc).join(), built.budget, built.used, built.hits.map((hit) => (hit.fits ? 'F' : 'S')).join(''),
    built.answer, built.citations.map((entry) => entry.number).join(), built.random.lists, built.random.percent, built.practice.cited.join()];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.trace, replay.label);
  // The API's docs skip the second hit, of 28 words, and the fifth; the leave policy skips the third, of 26, and the fifth.
  assert.deepEqual(further().map(({ trace: built }) => [built.hits.map((hit) => (hit.fits ? 'F' : 'S')).join(''), built.hits.map((hit) => hit.words), built.used, built.budget]),
    [['FSFFS', [9, 28, 8, 9, 12], 26, 30], ['FFSFS', [7, 11, 26, 11, 12], 29, 34]]);
  assert.deepEqual(further().map(({ trace: built }) => built.citations.map((entry) => [entry.number, entry.shipped, entry.right])), [
    [[1, 'rate-limits.md', 'rate-limits.md'], [2, 'rate-limits-faq.md', 'errors.md'], [3, 'errors.md', 'retry-after.md'], [5, 'enterprise.md', 'no such source']],
    [[2, 'leave-start.md', 'leave-start.md'], [1, 'leave-policy.md', 'leave-policy.md'], [3, 'leave-faq.md', 'leave-pay.md'], [5, 'leave-abroad.md', 'no such source']],
  ]);
  assert.deepEqual(further().map(({ trace: built }) => [built.wrong, built.random, built.practice]), [
    [3, { lists: 2000, prompts: 1990, withWrong: 780, numbers: 5181, wrong: 968, empty: 10, percent: '18.7' }, { cited: [1, 3, 2, 4], worked: [2, 4], unknown: [4] }],
    [2, { lists: 500, prompts: 500, withWrong: 204, numbers: 1280, wrong: 254, empty: 0, percent: '19.8' }, { cited: [1, 3, 2, 4, 6], worked: [2], unknown: [4, 6] }],
  ]);
});

test('each further input states what was measured in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its hits give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its hits give");
});

test('each further input: the hits drop into the list one after another, and the frame of the meter grows to the budget', () => {
  for (const replay of further()) {
    const { data: input, label } = replay;
    const heights = input.hits.map(() => []);
    const firsts = input.hits.map(() => null);
    const widths = [];
    for (const t of momentsOf(replay.timeline, 'intro', 0.02)) {
      const drawn = drawnFor(replay, t);
      input.hits.forEach(([doc], index) => {
        const name = drawn.texts.find((entry) => entry.text === `hit ${index + 1}` && near(entry.x, LEFT));
        if (!name) return;
        assert.ok(name.y >= hitY(index) - DROP - 1e-9 && name.y <= hitY(index) + 1e-9, `${label}: hit ${index + 1} drops from just above its place`);
        assert.ok(drawn.texts.some((entry) => entry.text === doc && near(entry.x, DOC_X) && near(entry.y, name.y)), `${label}: hit ${index + 1}: its document drops with it`);
        heights[index].push(name.y);
        if (firsts[index] === null) firsts[index] = t;
      });
      const meter = drawn.strokes.find((rect) => rect.color === COLOR.line && near(rect.x, METER_X + 0.5) && near(rect.y, 68.5));
      if (meter) { assert.ok(meter.w <= METER_W + 1e-9); widths.push(meter.w); }
    }
    heights.forEach((seen, index) => {
      seen.forEach((y, step) => step === 0 || assert.ok(y >= seen[step - 1] - 1e-9, `${label}: hit ${index + 1} only goes down`));
      assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && near(seen.at(-1), hitY(index)), `${label}: hit ${index + 1} is seen dropping, and rests in its place`);
    });
    firsts.forEach((first, index) => index === 0 || assert.ok(first > firsts[index - 1], `${label}: hit ${index + 1} comes in after hit ${index}`));
    widths.forEach((width, step) => step === 0 || assert.ok(width >= widths[step - 1] - 1e-9, `${label}: the frame only grows`));
    assert.ok(new Set(widths.map((width) => width.toFixed(1))).size >= 8 && near(widths.at(-1), METER_W), `${label}: the frame is seen growing to the width of the budget`);
  }
});

test('each further input: a cursor tries the hits in turn, each sum is written as its hit is tried, and the meter fills by the words of a hit only while that hit is tried and kept', () => {
  for (const replay of further()) {
    const { data: input, label } = replay;
    const s = studyOf(input);
    const rows = [];
    const written = input.hits.map(() => null);
    let width = 0;
    for (const t of momentsOf(replay.timeline, 'pack', 0.02)) {
      const now = replay.at(t);
      const drawn = drawnFor(replay, t);
      const cursor = drawn.strokes.filter((rect) => rect.color === COLOR.ink && rect.w === 490 && rect.h === 18);
      assert.ok(cursor.length <= 1);
      if (cursor.length) {
        const row = (cursor[0].y + 13.5 - HIT_Y) / HIT_STEP;
        if (rows.length) assert.ok(row >= rows.at(-1) - 1e-9, `${label}: the cursor only goes down`);
        now.hits.forEach((hit, index) => { if (hit.tried > 0 && hit.tried < 1) assert.ok(near(row, index), `${label}: the cursor stands on hit ${index + 1} while it is tried, at ${t.toFixed(2)}`); });
        rows.push(row);
      }
      s.words.forEach((count, index) => {
        const sum = `${s.before[index]} + ${count} = ${s.before[index] + count}`;
        const shown = drawn.texts.find((entry) => entry.text === (s.fits[index] ? `${sum}: fits` : `${sum}, over ${input.budget}: skipped`) && near(entry.x, 300) && near(entry.y, hitY(index)));
        if (shown && written[index] === null) {
          written[index] = t;
          assert.equal(shown.color, s.fits[index] ? COLOR.green : COLOR.red, `${label}: hit ${index + 1} is ${s.fits[index] ? 'kept, in green' : 'skipped, in red'}`);
          assert.ok(cursor.length && near((cursor[0].y + 13.5 - HIT_Y) / HIT_STEP, index, 0.02), `${label}: the sum of hit ${index + 1} is written while the cursor stands on it`);
        }
      });
      const fill = drawn.rects.find((rect) => rect.color === COLOR.green && near(rect.x, METER_X) && near(rect.y, 68) && rect.h === 13);
      const filled = fill ? fill.w : 0;
      const trying = now.hits.filter((hit) => hit.fits && hit.tried > 0 && hit.tried < 1);
      assert.ok(filled <= METER_W * now.used / input.budget + METER_W * Math.max(0, ...trying.map((hit) => hit.words)) / input.budget + 1e-9, `${label}: never more than the hits kept, and the one being tried`);
      if (filled > width + 1e-9) assert.ok(now.hits.some((hit) => hit.fits && hit.tried > 0 && hit.tried <= 1 && filled <= METER_W * (hit.before + hit.words) / input.budget + 1e-9), `${label}: the meter grows only by a hit that is kept, at ${t.toFixed(2)}`);
      assert.ok(filled >= width - 1e-9, `${label}: the meter only fills`);
      width = filled;
    }
    written.forEach((t, index) => assert.ok(t !== null && (index === 0 || t > written[index - 1]), `${label}: the sum of hit ${index + 1} is written after the one before it`));
    assert.ok(new Set(rows.map((row) => row.toFixed(2))).size >= 12 && near(rows.at(-1), 4), `${label}: the cursor is seen going down to the last hit`);
    assert.ok(near(width, METER_W * s.used / input.budget, 1e-9), `${label}: the meter ends at ${s.used} of ${input.budget} words`);
    assert.equal(drawnFor(replay, beatIn(replay, 'number').start + 0.1).strokes.filter((rect) => rect.w === 490).length, 0, `${label}: the cursor is gone once the packing is done`);
  }
});

test('each further input: each kept hit gets its number, and then its source travels from the list of hits to its place beside the context', () => {
  for (const replay of further()) {
    const { data: input, label } = replay;
    const s = studyOf(input);
    const seen = s.sources.map(() => new Set());
    const landed = s.sources.map(() => null);
    const nearest = s.sources.map(() => 0);
    for (const t of momentsOf(replay.timeline, 'number', 0.02)) {
      const drawn = drawnFor(replay, t);
      const now = replay.at(t);
      s.sources.forEach(({ number, doc }, index) => {
        const place = s.taken[index];
        const from = [DOC_X, hitY(place)];
        const to = [SOURCE_X + `[${number}]  `.length * CHAR, CONTEXT_Y + index * CONTEXT_STEP];
        const moving = drawn.texts.filter((entry) => entry.text === doc && entry.color === COLOR.green);
        const arrived = drawn.texts.find((entry) => entry.text === `[${number}]  ${doc}` && near(entry.x, SOURCE_X));
        for (const entry of moving) {
          const p = (entry.x - from[0]) / (to[0] - from[0]);
          assert.ok(p >= -1e-9 && p <= 1 + 1e-9 && near(entry.y, from[1] + (to[1] - from[1]) * p, 1e-6), `${label}: ${doc} keeps to the straight way from its hit to its place, at ${t.toFixed(2)}`);
          assert.ok(drawn.texts.some((text) => text.text === `passage [${number}]` && near(text.y, hitY(place)) && text.alpha === 1), `${label}: ${doc} leaves once its hit has its number`);
          assert.equal(arrived, undefined, `${label}: ${doc} is written in its place only when it arrives`);
          seen[index].add(entry.x.toFixed(1));
          nearest[index] = Math.max(nearest[index], p);
        }
        if (arrived) {
          assert.ok(near(arrived.y, CONTEXT_Y + index * CONTEXT_STEP) && arrived.alpha === 1, `${label}: ${doc} beside line ${number} of the context`);
          assert.ok(now.hits[place].carried >= 1, `${label}: ${doc} is written in its place once its carry is done, at ${t.toFixed(2)}`);
          if (landed[index] === null) landed[index] = t;
        }
      });
    }
    seen.forEach((places, index) => assert.ok(places.size >= 8, `${label}: source ${index + 1} is seen on its way, at ${places.size} places`));
    nearest.forEach((p, index) => assert.ok(p > 0.98, `${label}: source ${index + 1} is seen within 2% of its place before it is written there: ${p.toFixed(3)}`));
    landed.forEach((t, index) => assert.ok(t !== null && (index === 0 || t > landed[index - 1]), `${label}: source ${index + 1} arrives after the one before it`));
  }
});

test('each further input: the model writes its answer out, line after line, with a caret at the end of what is written', () => {
  for (const replay of further()) {
    const { label } = replay;
    const lines = linesOf(replay.data.answer);
    assert.equal(lines.join(' '), replay.data.answer, `${label}: the lines are the whole answer`);
    const counts = new Set();
    for (const t of momentsOf(replay.timeline, 'answer', 0.02)) {
      const drawn = drawnFor(replay, t);
      const written = lines.map((line, index) => drawn.texts.find((entry) => near(entry.x, LEFT) && near(entry.y, ANSWER_Y + index * ANSWER_STEP)));
      written.forEach((entry, index) => {
        if (!entry) return;
        assert.ok(lines[index].startsWith(entry.text), `${label}: line ${index + 1} is written from its start`);
        if (index > 0) assert.equal(written[index - 1]?.text, lines[index - 1], `${label}: a line is begun only once the one before it is written`);
      });
      const carets = drawn.rects.filter((rect) => rect.color === COLOR.ink && rect.w === 2 && rect.h === 12);
      const total = written.reduce((sum, entry) => sum + (entry ? entry.text.length : 0), 0);
      if (total > 0 && total < lines.join('').length) {
        assert.equal(carets.length, 1, `${label}: a caret while the answer is written, at ${t.toFixed(2)}`);
        const open = written.findIndex((entry, place) => entry && entry.text.length < lines[place].length);
        const at = open >= 0 ? written[open].text.length : 0;
        assert.ok(near(carets[0].x, LEFT + at * CHAR + 1, 1e-6), `${label}: the caret stands at the end of what is written`);
      } else assert.equal(carets.length, 0, `${label}: no caret before or after`);
      counts.add(total);
    }
    assert.ok(counts.size >= 30, `${label}: the answer is seen being written: ${counts.size} lengths`);
  }
});

test('each further input: for each citation a box travels from its row to the entry it opens: a hit as shipped, a source of the prompt with the list, and an empty place in red for the number no passage has', () => {
  for (const replay of further()) {
    const { data: input, label } = replay;
    const s = studyOf(input);
    const around = (x, y, chars) => ({ x: x - 4, y: y - 12, w: chars * CHAR + 8, h: 17 });
    for (const [kind, color, target, written] of [
      ['shipped', COLOR.amber, (entry) => around(DOC_X, hitY(entry.number - 1), entry.shipped.length), (entry) => `as shipped: ${entry.shipped}`],
      ['list', COLOR.green, (entry) => around(SOURCE_X, CONTEXT_Y + (entry.number - 1) * CONTEXT_STEP, entry.right === 'no such source' ? 3 : `[${entry.number}]  ${entry.right}`.length), (entry) => `with the list: ${entry.right}`]]) {
      const progress = s.citations.map(() => new Set());
      for (const t of momentsOf(replay.timeline, kind, 0.02)) {
        const drawn = drawnFor(replay, t);
        const boxes = drawn.strokes.filter((rect) => (rect.color === color || rect.color === COLOR.red) && rect.h >= 16.9 && rect.h <= 17.1);
        assert.ok(boxes.length <= 1, `${label}: one lookup at a time, at ${t.toFixed(2)}`);
        s.citations.forEach((entry, index) => {
          const box = boxes.length ? along(boxes[0], around(LEFT, CITE_Y + index * CITE_STEP, 3), target(entry)) : null;
          const result = drawn.texts.find((text) => text.text === written(entry) && near(text.y, CITE_Y + index * CITE_STEP));
          if (box !== null) {
            progress[index].add(box.toFixed(2));
            if (boxes[0].color === COLOR.red) assert.ok(kind === 'list' && entry.right === 'no such source' && near(box, 1), `${label}: only a number in no list ends on an empty place, in red, at ${t.toFixed(2)}`);
            if (result && result.alpha > 0) assert.ok(near(box, 1), `${label}: [${entry.number}]: the result is written once the lookup has arrived`);
          }
        });
      }
      progress.forEach((seen, index) => assert.ok(seen.size >= 8 && seen.has('1.00'), `${label}, ${kind}: the lookup of [${s.citations[index].number}] is seen on its way, and arriving`));
    }
    const unknown = s.citations.findIndex((entry) => entry.right === 'no such source');
    const list = beatIn(replay, 'list');
    const red = drawnFor(replay, list.start + 0.45 + unknown * 0.85 + 0.45 + 0.2).strokes.filter((rect) => rect.color === COLOR.red);
    assert.equal(red.length, 1, `${label}: the number no passage has ends on an empty place, in red`);
    assert.ok(near(red[0].y, CONTEXT_Y + (s.citations[unknown].number - 1) * CONTEXT_STEP - 12, 1e-9) && near(red[0].w, 3 * CHAR + 8, 1e-9), `${label}: the empty place of passage ${s.citations[unknown].number}`);
  }
});

test('each further input: the counts and the practice line drop into place', () => {
  for (const replay of further()) {
    const { data: input, label } = replay;
    const s = studyOf(input);
    const wrong = s.citations.filter((entry) => !entry.same).length;
    for (const [kind, start, y] of [['count', `as shipped, ${wrong} of ${s.citations.length} links`, 422], ['count', `${grouped(input.random.lists)} random result lists`, 440], ['practice', 'practice:', 462]]) {
      const heights = [];
      for (const t of momentsOf(replay.timeline, kind, 0.02)) {
        const line = drawnFor(replay, t).texts.find((entry) => entry.text.startsWith(start));
        if (line) { assert.ok(line.y <= y + 1e-9 && line.y >= y - DROP - 1e-9, `${label}: ${start} drops from just above its place`); heights.push(line.y); }
      }
      heights.forEach((height, index) => index === 0 || assert.ok(height >= heights[index - 1] - 1e-9, `${label}: ${start} only goes down`));
      assert.ok(new Set(heights.map((height) => height.toFixed(2))).size >= 5 && near(heights.at(-1), y), `${label}: ${start} is seen dropping, and rests in its place`);
    }
    const count = beatIn(replay, 'count');
    const early = drawnFor(replay, count.start + 1.2).texts.map((entry) => entry.text);
    assert.ok(early.some((text) => text.startsWith(`as shipped, ${wrong} of`)) && !early.some((text) => text.startsWith(grouped(input.random.lists))), `${label}: this answer's count comes before the random lists`);
  }
});

test('each further input: the steps come in order, the hits tried one after another, the lookup that shipped before the lookup in the list, and nothing taken back', () => {
  for (const replay of further()) {
    const { label } = replay;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const at = replay.at(t);
      const tried = at.hits.map((hit) => hit.tried);
      for (let index = 1; index < tried.length; index += 1) assert.ok(tried[index - 1] >= tried[index], `${label}: in order at ${t}`);
      assert.equal(at.used, at.hits.filter((hit) => hit.fits && hit.tried === 1).reduce((sum, hit) => sum + hit.words, 0));
      assert.ok(at.used <= at.budget);
      if (tried.some((value) => value > 0)) assert.ok(at.hits.every((hit) => hit.shown === 1), `${label}: the five hits are listed before the first is tried at ${t}`);
      if (at.hits.some((hit) => hit.numbered > 0)) assert.ok(tried.every((value) => value === 1), `${label}: the numbers come after the packing at ${t}`);
      at.context.forEach((entry) => assert.equal(entry.alpha, at.hits.find((hit) => hit.number === entry.source.number).numbered, `${label}: a line of the context appears with the number of its hit`));
      for (const key of ['asShipped', 'withList']) {
        const values = at.citations.map((entry) => entry[key]);
        for (let index = 1; index < values.length; index += 1) assert.ok(values[index - 1] >= values[index], `${label}: ${key} goes row by row at ${t}`);
      }
      if (at.citations.some((entry) => entry.asShipped > 0)) assert.equal(at.answer.alpha, 1, `${label}: the answer is shown before its citations are looked up at ${t}`);
      if (at.citations.some((entry) => entry.withList > 0)) assert.ok(at.citations.every((entry) => entry.asShipped === 1), `${label}: the list comes after what shipped at ${t}`);
      if (at.answer.alpha > 0) assert.ok(at.context.every((entry) => entry.alpha === 1));
      if (at.count.alpha > 0) assert.ok(at.citations.every((entry) => entry.withList === 1));
      assert.ok(at.count.alpha >= at.count.measured);
      assert.ok(at.caption.length > 20, `${label}: caption at ${t}`);
      assert.deepEqual([at.hits.length, at.context.length, at.citations.length], [5, replay.trace.context.length, replay.trace.citations.length]);
      const values = [...at.hits.flatMap((hit) => [hit.shown, hit.tried, hit.numbered, hit.carried]), ...at.context.map((entry) => entry.alpha), at.answer.alpha, at.answer.typed / Math.max(1, linesOf(replay.data.answer).join('').length),
        ...at.citations.flatMap((entry) => [entry.lookShipped, entry.asShipped, entry.lookList, entry.withList]), at.count.alpha, at.count.measured, at.practice, at.used / at.budget, at.frame];
      for (const value of values) assert.ok(value >= 0 && value <= 1 + 1e-12, `${label}: a value in range at ${t}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-12, `${label}: nothing is taken back at ${t}`));
      before = values;
    }
  }
});

test('each further input: every step ends on its own picture, with no cursor and no lookup, and every text that is shown on the canvas, inside the margin and apart from the others', () => {
  for (const replay of further()) {
    const { label } = replay;
    for (const beat of replay.timeline.beats) {
      const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
      const what = `${label}, end of ${beat.kind}`;
      assert.deepEqual(drawn.strokes.map((item) => [item.x, item.y, item.h, item.color]), [[METER_X + 0.5, 68.5, 12, COLOR.line]], `${what}: only the frame of the meter`);
      assert.equal(drawn.rects.filter((rect) => rect.w === 2 && rect.h === 12).length, 0, `${what}: no caret`);
      for (const item of drawn.texts) assert.ok(item.alpha === 1 && (item.x === LEFT || [DOC_X, 222, 300, SOURCE_X, METER_X, 70, 320, 580].includes(item.x)), `${what}: "${item.text}" in place`);
    }
    keepsApart(replay, label);
  }
});

test('each further input finishes on its hits, the context with its sources, its answer, its citations and its counts, every text in its place', () => {
  for (const replay of further()) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, replay.data, replay.label);
    const at = replay.at(replay.timeline.duration);
    assert.deepEqual([at.finished, at.count.alpha, at.count.measured, at.practice, at.cursor], [true, 1, 1, 1, null], replay.label);
  }
  sameTexts(frame(W, H, scene, drawScene, timeline.duration).texts, finishedTextsFor(data), "the lesson's hits");
  sameShapes(frame(W, H, scene, drawScene, timeline.duration), data, "the lesson's hits");
});

// The inputs at the edges of the limits. edited() is the lesson's input with changes made: a change sets the value at a
// path of names and places, or with gone takes the name away. withDocs() gives the five hits other documents, and the
// practice's list of sources with them.
const gone = Symbol('gone');
const lesson = () => structuredClone(data);
const changed = (input, changes) => {
  for (const [path, value] of changes) {
    const holder = path.slice(0, -1).reduce((inner, part) => inner[part], input);
    if (value === gone) delete holder[path.at(-1)];
    else holder[path.at(-1)] = value;
  }
  return input;
};
const edited = (...changes) => changed(lesson(), changes);
const withDocs = (names) => {
  const input = lesson();
  input.hits.forEach((hit, index) => { hit[0] = names[index]; });
  input.practice.sources = { 1: names[0], 2: names[2], 3: names[4] };
  return input;
};
const text = (k, value) => edited([['hits', k, 1], value]);
const answer = (value) => edited([['answer'], value]);
const practice = (value) => edited([['practice', 'answer'], value]);
const counts = (lists, prompts, withWrong, numbers, wrong, empty) => edited([['random'], { lists, prompts, withWrong, numbers, wrong, empty }]);
const wordsOf = (count) => Array(count).fill('word').join(' ');
const DOCS = data.hits.map(([doc]) => doc);
const DOCS21 = ['refunds-eu-2026-q4.md', 'refund-policy-2026.md', 'refund-calendar-q4.md', 'refunds-us-2026-q4.md', 'cards-that-paid-q4.md'];
const WIDE_TEXTS = ['Refunds in Europe reach the card that paid within 5 working days or so.', 'Weekends and public holidays do not count as working days for a refund.',
  'A refund goes back to the card that paid, or another if that is closed.'];
const WIDE_ANSWER = 'A refund takes 5 working days in Europe [1], and weekends and public holidays do not count as working days for refunds either [2]. '
  + 'It goes to the card that paid [3] or another [4].';
const PRACTICE_130 = 'See [1, 2, 3, 4, 6, 7, 8, 9, 10] and [5] and [1].';
const MOST = 999999;
const WIDEST = {
  hits: [[DOCS21[0], WIDE_TEXTS[0]], [DOCS21[1], wordsOf(99)], [DOCS21[2], WIDE_TEXTS[1]], [DOCS21[3], wordsOf(90)], [DOCS21[4], WIDE_TEXTS[2]]],
  budget: 99,
  answer: WIDE_ANSWER,
  practice: { answer: PRACTICE_130, sources: { 1: DOCS21[0], 2: DOCS21[2], 3: DOCS21[4] } },
  random: { lists: MOST, prompts: MOST, withWrong: MOST, numbers: MOST, wrong: MOST, empty: 0 },
};
const LIMIT_CASES = [
  ["the lesson's hits", lesson()],
  ["the lesson's hits with the budget and the counts written 32.0, 1000.0, 994.0, 407.0, 2572.0, 500.0 and 6.0",
    edited([['budget'], 32.0], [['random'], { lists: 1000.0, prompts: 994.0, withWrong: 407.0, numbers: 2572.0, wrong: 500.0, empty: 6.0 }])],
  ["the hits of an API's docs, the first further input", structuredClone(alternateInputs[0])],
  ['the hits of a leave policy, the second further input', structuredClone(alternateInputs[1])],
  ['every document at its longest, 21 characters', withDocs(DOCS21)],
  ['documents of digits, dots, dashes and underscores, one from a digit', withDocs(['0-refunds_eu.md', 'refunds.policy-v2.md', 'refunds_calendar.md', 'refunds-us.v1.md', '9cards.md'])],
  ['a document named constructor', withDocs(['constructor', ...DOCS.slice(1)])],
  ['a skipped hit of 99 words', text(1, wordsOf(99))],
  ['a budget of 99 words, which hits of 99 and 90 words do not fit beside the first', edited([['budget'], 99], [['hits', 1, 1], wordsOf(99)], [['hits', 3, 1], wordsOf(90)])],
  ['a skipped hit of 31 words beside the long one of 32', text(3, wordsOf(31))],
  ['a line of the context of 75 characters', text(2, 'Weekends and public holidays do not count as working days for a refund.')],
  ['a passage of printable signs', text(4, 'A refund goes to the card that paid: ~100% & #1!')],
  ['passages that fill the budget to its last word', text(4, 'A refund goes back to the same card that paid for it.')],
  ['an answer of 180 characters', answer('A refund takes 5 working days in Europe [1], where weekends and public holidays do not count [2]. '
    + 'It goes back to the card that paid for it [3], or else to another card, later [4].')],
  ['a line of the answer of 130 characters', answer('A refund takes 5 working days in Europe [1], and weekends and public holidays do not count as working days for refunds either [2]. '
    + 'It goes to the card [3] or another [4].')],
  ['an answer whose first line holds two sentences in 76 characters', answer('A refund takes 5 working days in Europe [1]. No weekend counts as a day [2]. It goes to another card [4].')],
  ['an answer whose first two sentences would take 77 characters, so the second begins the next line', answer('A refund takes 5 working days in Europe [1]. Weekends do not count, ever [2]. It goes to another card [4].')],
  ['an answer on three lines', answer('A refund takes 5 working days in Europe [1]. Weekends and public holidays do not count [2]. It goes to the card that paid [3]. Or to another card [4].')],
  ['an answer that cites two numbers, 2 and 4', answer('Weekends do not count [2]. It goes to another card [4].')],
  ['an answer that cites one number twice', answer('A refund takes 5 working days in Europe [1]. Weekends do not count [2], nor holidays [2]. Or another card [4].')],
  ['a citation written [002]', answer('A refund takes 5 working days in Europe [1]. Weekends do not count [002]. It goes to the card that paid [3], or to another card [4].')],
  ['a citation of 5, whose hit was skipped', edited([['hits', 4, 1], wordsOf(20)], [['answer'], 'A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to another card [5].'],
    [['practice', 'sources'], { 1: 'refunds-eu.md', 2: 'refunds-calendar.md' }])],
  ['the largest number the practice can cite, 9007199254740991', practice('See [1, 9007199254740991] and [3].')],
  ['a line of the practice of 130 characters', practice(PRACTICE_130)],
  ['the counts at their largest, 999,999', counts(MOST, MOST, MOST, MOST, MOST, 0)],
  ['the counts at their smallest: one list, with one number and no wrong link', counts(1, 1, 0, 1, 0, 0)],
  ['no list that made no prompt, written -0', counts(994, 994, 407, 2572, 500, -0.0)],
  ['1 of 401 numbers wrong, just off halfway', counts(1, 1, 1, 401, 1, 0)],
  ['every name and line at its longest', WIDEST],
  ['null in place of the input', null],
  ['a list in place of the input', []],
  ['the input without its counts', edited([['random'], gone])],
  ['the input with a note beside its five parts', edited([['note'], 'x'])],
  ['the input with a note in place of its counts', edited([['random'], gone], [['note'], 'x'])],
  ['four hits', edited([['hits'], data.hits.slice(0, 4)])],
  ['six hits', edited([['hits'], [...data.hits, ['refunds-faq.md', 'Ask support.']]])],
  ['a hit of three parts', edited([['hits', 0], [...data.hits[0], 'x']])],
  ['a hit whose text is a number', edited([['hits', 0, 1], 10])],
  ['null in place of a hit', edited([['hits', 2], null])],
  ['null in place of the hits', edited([['hits'], null])],
  ['a hit as an object', edited([['hits', 0], { doc: data.hits[0][0], text: data.hits[0][1] }])],
  ['a document of 22 characters', withDocs([DOCS21[0], 'refunds-policy-2026.md', ...DOCS21.slice(2)])],
  ['a document named with a capital letter', withDocs(['Refunds-eu.md', ...DOCS.slice(1)])],
  ['a document named with a space', withDocs([...DOCS.slice(0, 4), 'cards .md'])],
  ['a document named from a dot', withDocs([...DOCS.slice(0, 2), '.refunds-calendar.md', ...DOCS.slice(3)])],
  ['a document named from a dash', withDocs([...DOCS.slice(0, 3), '-refunds-us.md', DOCS[4]])],
  ['a document with an empty name', withDocs([DOCS[0], '', ...DOCS.slice(2)])],
  ['a document named no such source', withDocs([...DOCS.slice(0, 3), 'no such source', DOCS[4]])],
  ['a document named with a slash', withDocs(['eu/refunds.md', ...DOCS.slice(1)])],
  ['two hits from one document', withDocs([...DOCS.slice(0, 3), DOCS[0], DOCS[4]])],
  ['a text with two spaces', text(0, 'Refunds in  Europe reach your card within 5 working days.')],
  ['a text with a tab', text(0, 'Refunds in\tEurope reach your card within 5 working days.')],
  ['a text with a line break', text(4, 'A refund goes to the card\nthat paid.')],
  ['a text with a letter outside ASCII', text(0, 'Refunds in Europe reach your card within 5 working days, caf\u00e9 or not.')],
  ['a text with a unit separator between two words', text(1, 'A refund\x1fis possible within 30 days of a charge.')],
  ['a text with a space at its end', text(4, 'A refund goes to the card that paid. ')],
  ['an empty text', text(3, '')],
  ['a skipped hit of 100 words', text(1, wordsOf(100))],
  ['a budget of 100 words', edited([['budget'], 100], [['hits', 1, 1], wordsOf(99)], [['hits', 3, 1], wordsOf(90)])],
  ['a budget of 0 words', edited([['budget'], 0])],
  ['a budget of 31.5 words', edited([['budget'], 31.5])],
  ['a budget of true', edited([['budget'], true])],
  ['a budget written as text', edited([['budget'], '32'])],
  ['null in place of the budget', edited([['budget'], null])],
  ['a budget of 9 words, under the 10 of the first hit', edited([['budget'], 9])],
  ['a budget of 1 word', edited([['budget'], 1])],
  ['a budget of 78 words, which every hit fits', edited([['budget'], 78])],
  ['a budget of 77 words, which only the fifth hit does not fit', edited([['budget'], 77])],
  ['a budget of 10 words, which only the first hit fits', edited([['budget'], 10])],
  ['a line of the context of 76 characters', text(2, 'Weekends and public holidays do not count as working days for refunding.')],
  ['null in place of the answer', answer(null)],
  ['an answer with two spaces', answer('A refund takes 5 working days in Europe [1].  Weekends do not count [2]. It goes to another card [4].')],
  ['an answer that cites a digit of another script', answer('A refund takes 5 working days in Europe [1]. Weekends do not count [\u0663]. It goes to another card [4].')],
  ['an empty answer', answer('')],
  ['an answer of 181 characters', answer('A refund takes 5 working days in Europe [1], where weekends and public holidays do not count [2]. '
    + 'It goes back to the card that paid for it [3], or else to another card, slowly [4].')],
  ['a line of the answer of 131 characters', answer('A refund takes 5 working days in Europe [1], and weekends and public holidays do not count as working days for refunds, either [2]. '
    + 'It goes to the card [3] or another [4].')],
  ['an answer on four lines', answer('A refund takes 5 working days in Europe [1]. Weekends and public holidays do not count [2]. '
    + 'It goes back to the card that paid for it [3]. Or else it goes on to another card [4].')],
  ['an answer that cites one number', answer('It goes to another card [4].')],
  ['an answer that cites five numbers', answer('A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to the card that paid [3] [1], or to another card [4].')],
  ['an answer with no citation', answer('A refund takes 5 working days in Europe.')],
  ['a citation of 0', answer('A refund takes 5 working days in Europe [0]. Weekends do not count [2]. It goes to another card [4].')],
  ['a citation of 6', answer('A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to another card [6].')],
  ['a citation of 100000000000000000000', answer('A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to another card [100000000000000000000].')],
  ['an answer whose last citation has a passage', answer('A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to the card that paid [3].')],
  ['an answer that cites 4 first and 1 last', answer('It goes to another card [4]. Weekends do not count [2]. A refund takes 5 working days in Europe [1].')],
  ['a last citation of 5, whose hit is in the prompt', answer('A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to the card that paid [5].')],
  ['a citation that no passage has, before the last', answer('A refund takes 5 working days in Europe [1]. It goes to another card [4]. Weekends do not count [2], really [4].')],
  ['the first citation that shipped wrong opens the third hit', answer('A refund takes 5 working days in Europe [1]. It goes to the card that paid [3], or to another card [4].')],
  ['the only citation that shipped wrong is the last', answer('A refund takes 5 working days in Europe [1], as said before [1]. Or another card [4].')],
  ['a skipped hit of 32 words, as long as the long one', text(3, wordsOf(32))],
  ['the practice without its sources', edited([['practice', 'sources'], gone])],
  ['the practice with a note', edited([['practice', 'note'], 'x'])],
  ['null in place of the practice', edited([['practice'], null])],
  ['a practice answer with two spaces', practice('See [1, 2]  and [3].')],
  ['null in place of the practice answer', practice(null)],
  ["the sources of the practice numbered as the retriever's hits", edited([['practice', 'sources'], { 1: DOCS[0], 2: DOCS[1], 3: DOCS[2] }])],
  ['the sources of the practice with a fourth', edited([['practice', 'sources', '4'], DOCS[3]])],
  ['the sources of the practice numbered from 0', edited([['practice', 'sources'], { 0: DOCS[0], 1: DOCS[2], 2: DOCS[4] }])],
  ['the sources of the practice as a list', edited([['practice', 'sources'], [DOCS[0], DOCS[2], DOCS[4]]])],
  ['the sources of the practice keyed 01', edited([['practice', 'sources'], { '01': DOCS[0], 2: DOCS[2], 3: DOCS[4] }])],
  ['the sources of the practice without the third', edited([['practice', 'sources', '3'], gone])],
  ['a practice that cites 9007199254740992', practice('See [1, 9007199254740992] and [3].')],
  ['a practice answer where the worked example finds nothing', practice('See [1, 2] and [3, 5].')],
  ['a practice answer where both find the same', practice('See [3] and [5].')],
  ['a line of the practice of 131 characters', practice('See [1, 2, 3, 4, 6, 7, 8, 9, 100] and [5] and [1].')],
  ['the counts without empty', edited([['random', 'empty'], gone])],
  ['the counts with a note', edited([['random', 'note'], 1])],
  ['null in place of the counts', edited([['random'], null])],
  ['a count of -1', edited([['random', 'empty'], -1])],
  ['a count of 994.5', edited([['random', 'prompts'], 994.5])],
  ['a count of 1,000,000', counts(MOST + 1, MOST + 1, 0, MOST + 1, 0, 0)],
  ['a count of true', edited([['random', 'empty'], true])],
  ['a count written as text', edited([['random', 'wrong'], '500'])],
  ['1,001 lists, of 994 prompts and 6 empty', edited([['random', 'lists'], 1001])],
  ['999 lists, of 994 prompts and 6 empty', edited([['random', 'lists'], 999])],
  ['no list made a prompt', counts(6, 0, 0, 0, 0, 6)],
  ['994 prompts with 993 numbers', edited([['random', 'numbers'], 993])],
  ['995 prompts with a wrong link, of 994', edited([['random', 'withWrong'], 995])],
  ['407 prompts with a wrong link and 406 wrong numbers', edited([['random', 'wrong'], 406])],
  ['2,573 of 2,572 numbers wrong', edited([['random', 'wrong'], 2573])],
  ['1 of 400 numbers wrong, 0.25%, exactly halfway', counts(1, 1, 1, 400, 1, 0)],
  ['73 of 400 numbers wrong, 18.25%', counts(1, 1, 1, 400, 73, 0)],
  ['3 of 400 numbers wrong, 0.75%, exactly halfway', counts(1, 1, 1, 400, 3, 0)],
];
const KEYS = [
  ['fields', /^the input holds exactly hits, budget, answer, practice, random$/],
  ['hits', /^the hits are 5 pairs of a document and its text: the packing tries a hit every 0\.8 s, and its cursor leaves after the fifth$/],
  ['documents', /^a hit comes from .*: a document is named with small letters, digits and \. _ -, from a letter or a digit, in at most 21 characters, so that it ends before its word count$/s],
  ['distinct', /^two hits come from one document: the figure finds the number of a hit by its document$/],
  ['texts', /^the text of [a-z0-9._-]+ is .*: words of printable ASCII one space apart, which both languages count alike$/s],
  ['words', /^[a-z0-9._-]+ has \d+ words: at most 99, so that the sum of a skipped hit ends inside the frame of the cursor$/],
  ['budget', /^the budget is .*: a whole number of words from 1 to 99, so that the sum of a skipped hit ends inside the frame of the cursor$/s],
  ['first', /^the first hit has \d+ words, over the budget of \d+: the captions say a later hit does not fit beside the first$/],
  ['every fits', /^every hit fits into \d+ words: the captions name the first that does not$/],
  ['later', /^no hit after the (second|third|fourth|fifth), the first one skipped, fits: the captions name a hit that becomes a passage of another number$/],
  ['context', /^a line of the context has \d+ characters: at most 75, so that it ends before the sources at 520 px$/],
  ['answer', /^the answer is .*: words of printable ASCII one space apart, which both languages read alike$/s],
  ['answer length', /^the answer has \d+ characters: at most 180, so that it is typed out by 3\.9 s of its step$/],
  ['answer line', /^a line of the answer has \d+ characters: at most 130, so that it ends inside the margin$/],
  ['answer lines', /^the answer takes \d+ lines: at most 3, as a fourth would run into the first citation$/],
  ['citations', /^the answer cites \d+ numbers: from 2 to 4, as the captions name the last apart from one or more before it, and a fifth row would run into the counts$/],
  ['outside', /^the answer cites \d+: what shipped looks a number up among the 5 hits$/],
  ['last', /^the last citation, \d, has a passage: the captions call it the one that no passage has$/],
  ['last opens', /^the last citation, \d, opens as shipped a hit that is in the prompt: the figure calls it a link to a passage that is not$/],
  ['early', /^the answer cites \d before its last citation: the captions say that only the last has no passage$/],
  ['first wrong', /^the first citation that shipped wrong, \d, opens the [a-z]+ hit: the captions call it the long passage that was skipped, the [a-z]+$/],
  ['long', /^the [a-z]+ hit, the first one skipped, has \d+ words, and another hit as many or more: the captions call it the long passage$/],
  ['practice', /^the practice holds exactly an answer and its sources$/],
  ['practice answer', /^the answer of the practice is .*: words of printable ASCII one space apart, which both languages read alike$/s],
  ['sources', /^the sources of the practice are .*: the list that the prompt was numbered with$/s],
  ['big', /^the practice cites \d+: at most 9007199254740991, a number that JavaScript holds exactly$/],
  ['worked', /^the worked example finds no citation in the answer of the practice: the captions name what it finds$/],
  ['only', /^the practice finds no more than the worked example: the captions say that the worked example finds only part$/],
  ['practice line', /^the line of the practice has \d+ characters: at most 130, inside the margin$/],
  ['counts', /^the counts of the random lists are .*: lists, prompts, withWrong, numbers, wrong, empty, each a whole number from 0 to 999999$/s],
  ['lists', /^\d+ random lists are not the \d+ that made a prompt and the \d+ that did not$/],
  ['prompts', /^no random list made a prompt: the counts need one$/],
  ['numbers', /^\d+ prompts hold \d+ numbers: every prompt numbers a passage$/],
  ['with wrong', /^\d+ prompts with a wrong link, of \d+$/],
  ['wrong links', /^\d+ prompts with a wrong link hold \d+ wrong numbers$/],
  ['wrong', /^\d+ of \d+ numbers point at the wrong passage: more than there are$/],
  ['percent', /^\d+ of \d+ numbers is [\d.]+%, exactly halfway at one decimal, which JavaScript rounds up and Python to the even digit$/],
  ['captions pace', /^the caption of the step [a-z]+ is read at [\d.]+ characters a second: at most 60$/],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these hits cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [123, 123]);
  const refused = {};
  const drawn = [];
  for (const [name, input] of LIMIT_CASES) {
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      continue;
    }
    drawn.push(name);
    // An input drawn at an edge is traced as it is found here, its captions say what its hits hold, it finishes on the
    // texts and shapes they give, and it keeps every text on the canvas, inside the margin, and apart, at the end of each step.
    const s = studyOf(input);
    const outside = (numbers) => [...new Set(numbers)].filter((number) => !(number >= 1 && number <= s.taken.length)).sort((a, b) => a - b);
    assert.deepEqual([built.used, built.hits.map((hit) => [hit.words, hit.before, hit.fits, hit.number]), built.context, built.sources, built.citations, built.wrong, built.unknown,
      built.random, built.practice], [s.used, s.words.map((count, index) => [count, s.before[index], s.fits[index], s.fits[index] ? s.taken.indexOf(index) + 1 : null]), s.context, s.sources,
      s.citations, s.citations.filter((entry) => !entry.same).length, outside(s.citations.map((entry) => entry.number)), { ...input.random, percent: percentOf(input.random) },
      { cited: s.found, worked: s.worked, unknown: outside(s.found) }], name);
    const replay = replayOf(input, null, name);
    claimsHold(input, built, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the hits hold`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, input, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 29, 'twenty-nine inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  const named = Object.fromEntries(LIMIT_CASES);
  // JSON's 32.0 is the number 32: the same hits as the lesson's.
  assert.deepEqual(buildTrace(named["the lesson's hits with the budget and the counts written 32.0, 1000.0, 994.0, 407.0, 2572.0, 500.0 and 6.0"]), trace);
  // A document of 21 characters ends at 212.3 px, 9.7 px before its word count at 222; "99 words" ends at 272.4 px,
  // before the sum at 300; the widest sum of a skipped hit, "99 + 99 = 198, over 99: skipped", ends at 495.3 px, inside
  // the frame of the cursor at 512.5; a line of the context of 75 characters ends at 500.5 px, before the sources at
  // 520; and a line of 130 characters ends at 847 px, inside the margin at 872.
  assert.ok(near(DOC_X + 21 * CHAR, 212.3, 1e-9) && near(222 + 'xx words'.length * CHAR, 272.4, 1e-9) && near(300 + '99 + 99 = 198, over 99: skipped'.length * CHAR, 495.3, 1e-9));
  assert.ok(near(LEFT + 75 * CHAR, 500.5, 1e-9) && near(LEFT + 130 * CHAR, 847, 1e-9) && near(LEFT - 5.5 + 490, 512.5, 1e-9));
  // A fourth line of the answer, at 339 px, would reach down to 341.31 px, into the first citation, whose letters reach
  // up to 335.81 px; a fifth citation, at 412 px, would reach 414.31 px, into the count of this answer, from 413.81 px.
  assert.ok(ANSWER_Y + 3 * ANSWER_STEP + 0.22 * 10.5 > CITE_Y - 0.78 * 10.5 && CITE_Y + 4 * CITE_STEP + 0.22 * 10.5 > 422 - 0.78 * 10.5);
  // A document named constructor is a name like any other: the figure finds a hit by comparing its name, and no object
  // is looked up by it.
  assert.equal(buildTrace(named['a document named constructor']).sources[0].doc, 'constructor');
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through, and with every name and line at its longest the texts keep apart', () => {
  // The caption of the practice, which says every number its line holds, is the fastest: that line holds at most 130
  // characters, 36 of them numbers and the commas between them, so its caption holds at most 186 characters, read at
  // 46.5 a second. The others say numbers of one or two digits, documents of at most 21 characters, and counts of at
  // most six digits: with every name at its longest, none is read at more than 41.2 characters a second.
  const replay = replayOf(WIDEST, null, 'the widest');
  const paces = replay.timeline.beats.map((beat) => [beat.kind, beat.caption.length / beat.duration]);
  const [fastest, pace] = paces.reduce((best, item) => (item[1] > best[1] ? item : best));
  assert.equal(fastest, 'practice');
  assert.ok(near(pace, 46.25, 1e-9), `${pace.toFixed(2)} characters a second at most`);
  assert.ok(paces.filter(([kind]) => kind !== 'practice').every(([, value]) => value <= 41.2));
  assert.equal(practiceLine(studyOf(WIDEST)).length, 130);
  keepsApart(replay, 'the widest');
  const end = drawnFor(replay, replay.timeline.duration);
  sameTexts(end.texts, finishedTextsFor(WIDEST), 'the widest');
  const right = Math.max(...end.texts.map((item) => boxOf(item).right));
  assert.ok(right <= 872, `the texts end by ${right.toFixed(1)} px`);
});
