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
