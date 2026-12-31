// The lesson animation must replay the real reading of the page: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, splitLines, chunksWithPaths, withHeading, words, best, paragraphChunks, W, H } from '../scenarios/prefix-chunks-with-heading-path/visuals/headingPathModel.js';
import { DROP, PAGE_X, CHAR, LIST_Y, RIGHT, CHUNK_X, CHUNK_Y, CHUNK_STEP, ALONE_X, PATH_X, COLOR, lineY, listText } from '../scenarios/prefix-chunks-with-heading-path/visuals/headingPathModel.js';
import { near as within, motionRecorder, momentsOf } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/prefix-chunks-with-heading-path/python/fixtures/page.json');
const expected = read('../scenarios/prefix-chunks-with-heading-path/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(splitLines('a\nb\n'), ['a', 'b']);
  assert.deepEqual(splitLines('a\n\n'), ['a', '']);
  assert.deepEqual(splitLines(''), []);
  // A heading closes every heading at its level or deeper; one that skips a level sits under the last open one.
  assert.deepEqual(chunksWithPaths('# A\n## B\n### C\none\n### D\ntwo\n## E\nthree\n# F\nfour\n'), [[['A', 'B', 'C'], 'one'], [['A', 'B', 'D'], 'two'], [['A', 'E'], 'three'], [['F'], 'four']]);
  assert.deepEqual(chunksWithPaths('# A\n### C\nx\n## D\ny'), [[['A', 'C'], 'x'], [['A', 'D'], 'y']]);
  assert.deepEqual(chunksWithPaths('Welcome.\n#  A  \n\n   \n  one  \n'), [[[], 'Welcome.'], [['A'], 'one']]);
  // Every chunk has its own copy of the path: a later heading does not reach back.
  const two = chunksWithPaths('# A\n## B\none\ntwo\n# C\nthree');
  assert.deepEqual(two.map(([path]) => path), [['A', 'B'], ['A', 'B'], ['C']]);
  assert.notEqual(two[0][0], two[1][0]);
  assert.deepEqual([withHeading([['Billing', 'Europe'], 'Five days.']), withHeading([[], 'Welcome.'])], ['Billing > Europe: Five days.', 'Welcome.']);
  assert.deepEqual([...words('Billing > Europe > Refunds: 5 days. the SIGN-IN page?')].sort(), ['5', 'billing', 'days', 'europe', 'page', 'refunds', 'sign-in', 'the']);
  assert.deepEqual([best('refunds in europe', ['invoices in japan', 'refunds in europe', 'refunds in japan']), best('refunds', ['refunds here', 'refunds there'])], [1, 0]);
  assert.throws(() => best('refunds', []), /there are no chunks to search/);
  assert.deepEqual(paragraphChunks('one\n two \n   \nthree\n# A\nfour\nfive'), [[[], 'one two'], [[], 'three'], [['A'], 'four five']]);
  assert.deepEqual(paragraphChunks(data.page), chunksWithPaths(data.page), 'a page with one line for each paragraph gives the same chunks either way');
  assert.equal(data.page.split('\n').length, 15, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about forty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'walk', 'walk', 'walk', 'walk', 'question', 'tally', 'practice']);
  const walks = timeline.beats.filter((beat) => beat.kind === 'walk');
  assert.deepEqual(walks.map((beat) => [beat.from, beat.to]), [[0, 3], [4, 5], [6, 10], [11, 13]], 'the four stretches of reading cover the fourteen lines');
  timeline.readAt.forEach((at, index) => {
    const walk = walks.find((beat) => index >= beat.from && index <= beat.to);
    assert.ok(at >= walk.start + 0.4 && at + 0.3 <= walk.start + walk.duration - 0.5, `line ${index} is read inside its beat, with time left to look`);
    if (index) assert.ok(at - timeline.readAt[index - 1] >= 0.7, `line ${index} follows the one before at a pace that can be read`);
  });
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A help page of 14 lines: 9 headings and 5 paragraphs',
    'threw the headings away. Now the two chunks about refunds differ in one word: 10 or 5',
    'the first paragraph gets a copy of the list: Billing, United States, Refunds',
    'The heading Invoices has level 3, so it first deletes what is open at level 3 or deeper: Refunds',
    'The heading Europe has level 2, and it closes 2 headings at once: United States and Invoices. The paragraphs under it get paths that start Billing, Europe',
    'The heading Access has level 1 and closes everything that was open. The last paragraph gets Access, Password',
    'Ask: How long do refunds take in Europe? The text alone shares 1 word with both refund chunks, and the first wins: the wrong one, under the heading United States. With its path, the chunk under Europe shares 2',
    'Over all 5 questions the text alone finds 3, and 2 of those only by a tie that the order of the page decided. With the path in front, all 5 are right',
    'A page of 9 lines then gives 3 chunks, where one chunk for each line makes 4']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the page is read one line at a time, and the list of open headings follows it', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const reads = at.lines.map((line) => line.read);
    for (let index = 1; index < reads.length; index += 1) assert.ok(reads[index - 1] >= reads[index], `in order at ${t}`);
    assert.ok(reads.filter((value) => value > 0 && value < 1).length <= 1, `one line at a time at ${t}`);
    const done = reads.filter((value) => value === 1).length;
    assert.deepEqual(at.path, done ? trace.lines[done - 1].path : [], `the list at ${t} is the path after the last line that was read`);
    assert.deepEqual(at.lines.filter((line) => line.open).map((line) => line.text.replace(/^#+ /, '')), at.path, `the green headings at ${t} are the entries of the list`);
    assert.ok(at.lines.filter((line) => line.current).length <= 1);
    at.chunks.forEach((chunk) => assert.equal(chunk.pathAlpha, at.lines.find((line) => line.chunk === chunk.number).read, 'a chunk gets its path when its paragraph is read'));
  }
  const walks = timeline.beats.filter((beat) => beat.kind === 'walk');
  const third = scene(walks[2].start + walks[2].duration - 0.01);
  assert.deepEqual([third.path, third.op.closed, third.op.opened], [['Billing', 'Europe', 'Invoices'], ['Refunds'], 'Invoices']);
  const europe = scene(timeline.readAt[6] + 0.31);
  assert.deepEqual([europe.path, europe.op.level, europe.op.closed, europe.op.opened], [['Billing', 'Europe'], 2, ['United States', 'Invoices'], 'Europe'], 'the heading Europe takes two headings out at once');
  assert.equal(scene(walks[0].start + 0.2).lines.some((line) => line.current), false, 'nothing is being read before the first line');
});

test('what shipped comes first, and the question is scored after the whole page is read', () => {
  const intro = beatOf('intro');
  const early = scene(intro.start + intro.duration - 0.01);
  assert.ok(early.lines.every((line) => line.shown === 1) && early.chunks.every((chunk) => chunk.textAlpha === 0 && chunk.pathAlpha === 0));
  const shipped = beatOf('shipped');
  const sent = scene(shipped.start + shipped.duration - 0.01);
  assert.ok(sent.chunks.every((chunk) => chunk.textAlpha === 1 && chunk.pathAlpha === 0), 'the chunks that shipped are text alone');
  assert.deepEqual(sent.chunks.filter((chunk) => chunk.twin === 1).map((chunk) => chunk.number), [0, 2], 'the two refund chunks are marked');
  const question = beatOf('question');
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    if (at.question.alpha > 0) assert.ok(at.lines.every((line) => line.read === 1), `the question waits for the page at ${t}`);
    assert.ok(at.question.plainAlpha >= at.question.headedAlpha, `the text alone is scored first at ${t}`);
    assert.ok(at.question.alpha >= at.question.plainAlpha);
    if (at.tally.alpha > 0) assert.equal(at.question.headedAlpha, 1);
  }
  const middle = scene(question.start + 2.0);
  assert.deepEqual([middle.question.plainAlpha, middle.question.headedAlpha], [1, 0]);
  assert.deepEqual([middle.question.plain.scores, middle.question.plain.pick, middle.question.headed.scores, middle.question.headed.pick, middle.question.wanted],
    [[1, 0, 1, 0, 0], 0, [1, 0, 2, 1, 0], 2, 2]);
});

test('the final scene holds the page, the five chunks with their paths, the scores, the picks, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok(end.lines.every((line) => line.shown === 1 && line.read === 1 && !line.current));
  assert.deepEqual(end.chunks.map((chunk) => [chunk.path.join(' > '), chunk.textAlpha, chunk.pathAlpha]),
    [['Billing > United States > Refunds', 1, 1], ['Billing > United States > Invoices', 1, 1], ['Billing > Europe > Refunds', 1, 1], ['Billing > Europe > Invoices', 1, 1], ['Access > Password', 1, 1]]);
  assert.deepEqual([end.path, end.op.closed, end.op.opened, end.op.line], [['Access', 'Password'], [], 'Password', '## Password']);
  assert.deepEqual(end.lines.filter((line) => line.open).map((line) => line.text), ['# Access', '## Password']);
  assert.deepEqual([end.question.alpha, end.question.plainAlpha, end.question.headedAlpha], [1, 1, 1]);
  assert.deepEqual(end.tally, { alpha: 1, right: { plain: 3, headed: 5 }, wanted: [2, 3, 0, 1, 4], plain: [0, 1, 0, 1, 4], headed: [2, 3, 0, 1, 4] });
  assert.deepEqual([end.practice, end.practiceTrace.lines, end.practiceTrace.perLine, end.practiceTrace.chunks.length], [1, 9, 4, 3]);
});

test('every sampled moment is consistent: fourteen lines, five chunks, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.lines.length, at.chunks.length], [14, 5]);
    const values = [...at.lines.flatMap((line) => [line.shown, line.read]), ...at.chunks.flatMap((chunk) => [chunk.textAlpha, chunk.pathAlpha, chunk.twin]),
      at.question.alpha, at.question.plainAlpha, at.question.headedAlpha, at.tally.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    at.chunks.forEach((chunk) => { if (chunk.pathAlpha > 0) assert.equal(chunk.textAlpha, 1, `a chunk has its text before it gets its path at ${t}`); });
    if (at.lines.some((line) => line.read > 0)) assert.ok(at.lines.every((line) => line.shown === 1), `the page is complete before it is read at ${t}`);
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

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visible = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
const moments = (from, to) => { const out = []; for (let t = from; t <= to + 1e-9; t += 0.02) out.push(t); return out; };
// Where a text lies on the straight way from one point to another: its share of the way, after checking that it is on it.
const shareOf = (item, [x0, y0], [x1, y1], what) => {
  const share = (item.x - x0) / (x1 - x0);
  assert.ok(within(item.y, y0 + (y1 - y0) * share, 1e-6), `${what} travels in a straight line`);
  return share;
};

test('the lines of the page drop in, one after another', () => {
  const heights = trace.lines.map(() => []);
  const firsts = trace.lines.map(() => Infinity);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const texts = visible(drawnAt(t));
    trace.lines.forEach((line, index) => {
      const item = texts.find((candidate) => candidate.text === line.text && within(candidate.x, PAGE_X) && candidate.y <= lineY(index) + 1e-9 && candidate.y >= lineY(index) - DROP - 1e-9);
      if (item) { heights[index].push(item.y); firsts[index] = Math.min(firsts[index], t); }
    });
  }
  heights.forEach((seen, index) => {
    rising(seen, `line ${index}`);
    assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], lineY(index)), `line ${index} is seen dropping into place`);
    if (index) assert.ok(firsts[index] > firsts[index - 1], `line ${index} comes after line ${index - 1}`);
  });
});

test('what shipped: the text of each paragraph travels from the page to its chunk, one after another, and the amber box grows across the two refund chunks', () => {
  let before = -Infinity;
  trace.chunks.forEach((chunk, number) => {
    const line = trace.lines.findIndex((each) => each.chunk === number);
    const shares = [];
    let first = Infinity;
    for (const t of momentsOf(timeline, 'shipped', 0.02)) {
      for (const item of visible(drawnAt(t)).filter((candidate) => candidate.text === chunk.text && candidate.x > PAGE_X + 1e-6)) {
        shares.push(shareOf(item, [PAGE_X, lineY(line)], [CHUNK_X, CHUNK_Y + number * CHUNK_STEP + 15], `chunk ${number}`));
        first = Math.min(first, t);
      }
    }
    rising(shares, `chunk ${number}`);
    assert.ok(distinct(shares) >= 8 && within(shares[shares.length - 1], 1), `chunk ${number} is seen travelling from line ${line} to its place`);
    assert.ok(first > before, `chunk ${number} leaves after chunk ${number - 1}`);
    before = first;
  });
  for (const number of [0, 2]) {
    const widths = [];
    for (const t of momentsOf(timeline, 'shipped', 0.02)) {
      const box = drawnAt(t).strokes.find((item) => item.color === COLOR.amber && within(item.x, CHUNK_X - 5.5) && within(item.y, CHUNK_Y + number * CHUNK_STEP + 3.5));
      if (box) widths.push(box.w);
    }
    rising(widths, `the box of chunk ${number}`);
    assert.ok(distinct(widths) >= 8 && within(widths[widths.length - 1], 338), `the box of chunk ${number} is seen growing across it`);
  }
});

test('the bar beside the line that is being read slides down to it from the line before, and drops onto the first line', () => {
  timeline.readAt.forEach((at, index) => {
    const ys = moments(at, at + 0.36).map((t) => drawnAt(t).rects.find((item) => item.color === COLOR.cell && item.w === 306)).filter(Boolean).map((bar) => bar.y + 12);
    rising(ys, `the bar to line ${index}`);
    // (once the last line is read the page is done and the bar goes, so its last sample is a hair short of that line)
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], lineY(index), 0.5) && ys[0] >= (index ? lineY(index - 1) : lineY(0) - DROP) - 1e-9,
      `the bar is seen moving to line ${index} from ${index ? `line ${index - 1}` : 'just above it'}`);
  });
});

test('once a heading is read its title travels from the page to the end of the list, what it closes falls out of the list, and the line of what it did drops in', () => {
  trace.lines.forEach((line, index) => {
    if (!line.level) return;
    const op = timeline.ops[index];
    const kept = (index ? trace.lines[index - 1].path : []).slice(0, line.level - 1);
    const to = [RIGHT + (listText(kept).length - 1 + (kept.length ? 2 : 0)) * CHAR, LIST_Y];
    const shares = [];
    const falls = op.closed.map(() => []);
    const said = [];
    const start = timeline.readAt[index] + 0.3;
    for (const t of moments(start, start + 0.42)) {
      const texts = visible(drawnAt(t));
      const title = texts.find((item) => item.text === `"${op.opened}"`);
      if (title) shares.push(shareOf(title, [PAGE_X + line.level * CHAR, lineY(index)], to, op.opened));
      op.closed.forEach((closed, k) => { const item = texts.find((candidate) => candidate.text === `"${closed}"` && candidate.y > LIST_Y + 1e-6); if (item) falls[k].push(item.y); });
      const did = texts.find((item) => item.text.startsWith(`level ${line.level}: del path[${line.level - 1}:]`) && item.text.endsWith(`append adds ${op.opened}`));
      if (did) said.push(did.y);
    }
    rising(shares, op.opened);
    assert.ok(distinct(shares) >= 5 && shares[shares.length - 1] > 0.95, `${op.opened} (line ${index}) is seen going into the list`);
    falls.forEach((seen, k) => {
      rising(seen, `${op.closed[k]} falling out`);
      assert.ok(distinct(seen) >= 4, `${op.closed[k]} is seen falling out of the list when line ${index} is read`);
    });
    rising(said, `what line ${index} did`);
    assert.ok(distinct(said) >= 5 && within(said[said.length - 1], 93), `what line ${index} did drops in`);
    assert.ok(drawnAt(start + 0.45).texts.some((item) => item.text === listText(line.path) && within(item.y, LIST_Y)), `the list then reads the path after line ${index}`);
  });
  assert.deepEqual(timeline.ops[6].closed, ['United States', 'Invoices'], 'the heading Europe is seen closing two headings');
});

test('when a paragraph is read its chunk gets a copy of the list, which travels from the list down to the chunk', () => {
  trace.chunks.forEach((chunk, number) => {
    const at = timeline.readAt[trace.lines.findIndex((each) => each.chunk === number)];
    const text = `${chunk.path.join(' > ')}:`;
    const shares = moments(at, at + 0.52).map((t) => visible(drawnAt(t)).find((item) => item.text === text)).filter(Boolean)
      .map((item) => shareOf(item, [RIGHT, LIST_Y], [CHUNK_X, CHUNK_Y + number * CHUNK_STEP], `the copy for chunk ${number}`));
    rising(shares, `the copy for chunk ${number}`);
    assert.ok(distinct(shares) >= 5 && within(shares[shares.length - 1], 1), `the copy for chunk ${number} is seen arriving`);
  });
});

test('the question is scored down each column: the box of best moves only for a higher score, takes its color when the column is done, and the result drops in after it', () => {
  const asked = trace.questions[0];
  // best keeps the first of the highest: the chunks where its pick changes
  const stopsOf = (scores) => scores.reduce((stops, score, n) => (n && score <= scores[stops[stops.length - 1]] ? stops : [...stops, n]), []);
  for (const [which, x, color, line, rest] of [['plain', ALONE_X, asked.plain.pick === asked.wanted ? COLOR.amber : COLOR.red, 'the text alone:', 350], ['headed', PATH_X, COLOR.green, 'with its path:', 368]]) {
    const { scores, pick } = asked[which];
    const firsts = scores.map(() => Infinity);
    const rows = [];
    const ys = [];
    let colored = Infinity;
    let result = Infinity;
    for (const t of momentsOf(timeline, 'question', 0.02)) {
      const drawn = drawnAt(t);
      const texts = visible(drawn);
      scores.forEach((score, number) => {
        const y = CHUNK_Y + number * CHUNK_STEP + 11;
        if (texts.some((item) => within(item.x, x) && item.text === String(score) && item.y <= y + 1e-9 && item.y >= y - DROP - 1e-9)) firsts[number] = Math.min(firsts[number], t);
      });
      const box = drawn.strokes.find((item) => within(item.x, x - 12.5) && item.w === 25);
      if (box) {
        rows.push((box.y + 2.5 - CHUNK_Y) / CHUNK_STEP);
        if (box.color === color) colored = Math.min(colored, t);
        else assert.equal(box.color, COLOR.dim, `${which}: the box takes its color only when the column is done`);
      }
      const said = texts.find((item) => item.text.startsWith(line));
      if (said) { ys.push(said.y); result = Math.min(result, t); }
    }
    firsts.forEach((first, number) => number && assert.ok(first > firsts[number - 1], `${which}: chunk ${number} is scored after chunk ${number - 1}`));
    rising(rows, `${which}: the box`);
    const rests = rows.filter((row) => Math.abs(row - Math.round(row)) < 1e-6).map(Math.round).filter((row, k, all) => !k || row !== all[k - 1]);
    assert.deepEqual(rests, stopsOf(scores), `${which}: the box stands on each new best, and nowhere else`);
    assert.equal(rests[rests.length - 1], pick, `${which}: and it ends on the pick of best`);
    assert.ok(colored > Math.max(...firsts) && result >= colored - 1e-9, `${which}: the verdict comes after the last chunk is scored, and the result with it`);
    rising(ys, `${which}: the result`);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], rest), `${which}: the result drops into place`);
  }
  assert.deepEqual([stopsOf(asked.plain.scores), stopsOf(asked.headed.scores)], [[0], [0, 2]], 'alone the box never leaves chunk 0, though chunk 2 ties it; with the path it moves to chunk 2');
});

test('the question, the tally and the practice line drop into place', () => {
  for (const [kind, start, rest] of [['question', 'question: How long do refunds', 332], ['tally', 'the 5 questions get chunks', 394], ['tally', '3 of 5 right', 412], ['practice', 'practice: join the lines', 436]]) {
    const heights = [];
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const item = visible(drawnAt(t)).find((candidate) => candidate.text.startsWith(start));
      if (item) heights.push(item.y);
    }
    rising(heights, start);
    assert.ok(distinct(heights) >= 5 && within(heights[heights.length - 1], rest), `${start}: the line drops into place`);
  }
});

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further help pages of its own (python/fixtures/alternate-inputs.json), each
// traced by the Python suite (alternate-traces.json): a shop of thirteen lines, then a grocer of fourteen, four levels
// deep. The tests below hold for them, and the lesson's own page draws exactly as published.
import { frame, micro } from './helpers/lesson-motion.mjs';
import { LEFT } from '../scenarios/prefix-chunks-with-heading-path/visuals/headingPathModel.js';

const alternateInputs = read('../scenarios/prefix-chunks-with-heading-path/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/prefix-chunks-with-heading-path/python/fixtures/alternate-traces.json');
// A further input the model turns away fails the tests of the further inputs, not the loading of this suite.
const replayOf = (input, name, stored) => {
  let built;
  try { built = buildTrace(input); } catch (error) { return { label: name, data: input, stored, error }; }
  const laid = buildTimeline(built);
  return { label: name, data: input, trace: built, stored: stored ?? built, timeline: laid, scene: (seconds) => sceneAt(laid, built, input, seconds),
    beatOf: (kind) => laid.beats.find((beat) => beat.kind === kind) };
};
const alternates = alternateInputs.map((input, index) => replayOf(input, `input ${index + 2}`, alternateTraces[index]));
const further = () => alternates.map((replay) => { assert.equal(replay.error, undefined, `${replay.label} is drawn`); return replay; });
const lessonReplay = replayOf(data, "the lesson's own page", expected);
const drawnFor = (replay, seconds) => frame(W, H, replay.scene, drawScene, seconds);
const captionsOf = (replay) => replay.timeline.beats.map((beat) => beat.caption);
const walksOf = (replay) => replay.timeline.beats.filter((beat) => beat.kind === 'walk');
const span = (from, to, every = 0.02) => { const out = []; for (let t = from; t <= to + 1e-9; t += every) out.push(t); return out; };
const PREFIX = 'this page cannot be drawn truthfully: ';

// The page read here apart from the model: the open heading of each level in a Map, where the model keeps a list and
// deletes from it. For every line, the path that is open after it and the lines of the headings in it; for every
// heading, what it takes out and what it appends; for every line of text, its chunk.
const pageLines = (text) => { const lines = text.split('\n'); if (lines.at(-1) === '') lines.pop(); return lines; };
const kindOf = (line) => (line.startsWith('#') ? 'heading' : (line.trim() ? 'text' : 'empty'));
// What a heading does to the open headings: those at its level or deeper are taken out, and it is put in.
const openHeading = (open, line, index) => {
  const hashes = /^#+/.exec(line)[0].length;
  const level = Math.min(hashes, open.size + 1);   // a heading that skips a level sits under the last open one
  const levels = [...open.keys()].sort((a, b) => a - b);
  const closed = levels.filter((depth) => depth >= level).map((depth) => open.get(depth).title);
  for (const depth of levels) if (depth >= level) open.delete(depth);
  const opened = line.slice(hashes).trim();
  open.set(level, { title: opened, line: index });
  return { level: hashes, closed, opened };
};
const openOf = (open) => [...open.keys()].sort((a, b) => a - b).map((depth) => open.get(depth));
const readPage = (text) => {
  const open = new Map();
  const chunks = [];
  const lines = pageLines(text).map((line, index) => {
    const entry = { text: line, ...(kindOf(line) === 'heading' ? openHeading(open, line, index) : {}) };
    entry.path = openOf(open).map((each) => each.title);
    entry.openLines = openOf(open).map((each) => each.line);
    if (kindOf(line) === 'text') { entry.chunk = chunks.length; chunks.push({ path: entry.path, text: line.trim(), line: index }); }
    return entry;
  });
  return { lines, chunks };
};
// The practice page read the same way, without a record for each line (a page at the edge has 999999): how many lines,
// how many of them text, and one chunk for each run of text lines, with the path open at its first line.
const readPractice = (text) => {
  const open = new Map();
  const lines = pageLines(text);
  const chunks = [];
  let perLine = 0;
  lines.forEach((line, index) => {
    if (kindOf(line) === 'heading') openHeading(open, line, index);
    if (kindOf(line) !== 'text') return;
    perLine += 1;
    if (index && kindOf(lines[index - 1]) === 'text') chunks.at(-1).text += ` ${line.trim()}`;
    else chunks.push({ path: openOf(open).map((each) => each.title), text: line.trim() });
  });
  return { lines: lines.length, perLine, chunks };
};
// The words of a text: every run of characters that starts and ends with one that is neither space nor . , : ? >
const wordSet = (text) => new Set(text.toLowerCase().match(/[^\s.,:?>]+(?:[.,:?>]+[^\s.,:?>]+)*/g) ?? []);
const sharedOf = (question, text) => { const asked = wordSet(question); return [...wordSet(text)].filter((word) => asked.has(word)).length; };
const firstBest = (question, texts) => {
  let winner = 0;
  let top = -1;
  texts.forEach((text, number) => { const score = sharedOf(question, text); if (score > top) { winner = number; top = score; } });
  return winner;
};
const headedText = (chunk) => (chunk.path.length ? `${chunk.path.join(' > ')}: ${chunk.text}` : chunk.text);
const listedNames = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join(''));
const counted = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;
const listOf = (titles) => `path = [${titles.map((title) => `"${title}"`).join(', ')}]`;
const didOf = (line) => `level ${line.level}: del path[${line.level - 1}:] takes out ${line.closed.length ? line.closed.join(', ') : 'nothing'}; append adds ${line.opened}`;
// The heading the twins share, as the captions name it in the plural and the singular.
const TOPIC_NAMES = { Refunds: ['refunds', 'refund'], Returns: ['returns', 'return'], Invoices: ['invoices', 'invoice'], Payments: ['payments', 'payment'],
  Fees: ['fees', 'fee'], Trials: ['trials', 'trial'], Repairs: ['repairs', 'repair'], Delivery: ['delivery', 'delivery'], Pickup: ['pickup', 'pickup'],
  Shipping: ['shipping', 'shipping'] };
// The words of text a that text b lacks.
const onlyIn = (a, b) => [...wordSet(a)].filter((word) => !wordSet(b).has(word));
// Everything the captions and the picture state, from the page alone.
const studyOf = (input) => {
  const { lines, chunks } = readPage(input.page);
  const plain = chunks.map((chunk) => chunk.text);
  const headed = chunks.map(headedText);
  const questions = input.questions.map(([text, wanted]) => ({ text, wanted, plain: plain.map((each) => sharedOf(text, each)), headed: headed.map((each) => sharedOf(text, each)),
    plainPick: firstBest(text, plain), headedPick: firstBest(text, headed) }));
  const at = chunks.map((chunk) => chunk.line);
  const asked = questions[0];
  return { lines, chunks, questions, asked, wrong: chunks[asked.plainPick], wanted: chunks[asked.wanted],
    stretches: [[0, at[0]], [at[0] + 1, at[1]], [at[1] + 1, at[3]], [at[3] + 1, at[4]]],
    rightPlain: questions.filter((entry) => entry.plainPick === entry.wanted).length, rightHeaded: questions.filter((entry) => entry.headedPick === entry.wanted).length,
    lucky: questions.filter((entry) => entry.plainPick === entry.wanted && entry.plain.filter((score) => score === Math.max(...entry.plain)).length > 1).length,
    practice: readPractice(input.longPage) };
};
// The nine captions, written here from the page alone.
const captionsFor = (input) => {
  const study = studyOf(input);
  const { lines, chunks, asked, wrong, wanted, stretches, practice } = study;
  const topic = TOPIC_NAMES[wanted.path.at(-1)];
  const [, second, third, fourth] = stretches.map(([from]) => lines[from]);
  return [
    `A help page of ${lines.length} lines: ${lines.filter((line) => line.level).length} headings and ${chunks.length} paragraphs. A heading starts with one # for each level.`,
    `What shipped made one chunk of each paragraph and threw the headings away. Now the two chunks about ${topic[0]} differ in one word: ${onlyIn(wrong.text, wanted.text)[0]} or ${onlyIn(wanted.text, wrong.text)[0]}.`,
    `Read the page from the top and keep the open headings in a list. Each heading is appended, and the first paragraph gets a copy of the list: ${chunks[0].path.join(', ')}.`,
    `The heading ${second.opened} has level ${second.level}, so it first deletes what is open at level ${second.level} or deeper: ${listedNames(second.closed)}. Then it is appended, and the next paragraph gets its copy.`,
    `The heading ${third.opened} has level ${third.level}, and it closes ${third.closed.length} headings at once: ${listedNames(third.closed)}. The paragraphs under it get paths that start ${third.path.join(', ')}.`,
    `The heading ${fourth.opened} has level ${fourth.level} and closes everything that was open. The last paragraph gets ${chunks[4].path.join(', ')}.`,
    `Ask: ${asked.text} The text alone shares ${asked.plain[asked.wanted]} word with both ${topic[1]} chunks, and the first wins: the wrong one, under the heading ${wrong.path[1]}. With its path, the chunk under ${wanted.path[1]} shares ${asked.headed[asked.wanted]}.`,
    `Over all ${study.questions.length} questions the text alone finds ${study.rightPlain}, and ${study.lucky} of those only by a tie that the order of the page decided. With the path in front, all ${study.rightHeaded} are right.`,
    `Practice variation: join the lines of one paragraph into one chunk. A page of ${practice.lines} lines then gives ${counted(practice.chunks.length, 'chunk')}, where one chunk for each line makes ${practice.perLine}.`,
  ];
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// Is a text on the straight way from one point to another?
const onWay = (item, [x0, y0], [x1, y1]) => { const share = (item.x - x0) / (x1 - x0); return share >= -1e-9 && share <= 1 + 1e-9 && within(item.y, y0 + (y1 - y0) * share, 1e-6); };
// The limit each refusal names, from its words: the keys of the Python suite's mirror of the limits.
const KEYS = [
  ['fields', /^the input is an object of exactly page, questions and longPage$/],
  ['page', /^the page is .+: a page is text, one line for each heading or paragraph$/],
  ['characters', /^line \d+ is .+: a page of printable characters is cut into lines and words alike by JavaScript and by Python$/],
  ['blank', /^line \d+ is empty: the page counts every line as a heading or a paragraph, and the bar reads each one$/],
  ['spaces', /^line \d+ is .+: a line has no space at either end, as its chunk is the line itself, which travels from where it is drawn$/],
  ['heading', /^line \d+ is .+: a heading is one # for each level, a space, and a title of letters and digits in words one space apart, which the list shows in quotes$/],
  ['skip', /^the heading .+ has level \d+ under \d+ open headings?: a heading that skips a level sits under the last open one, and the captions take its level for its place in the list$/],
  ['width', /^line \d+ is \d+ characters, which end at [\d.]+ px, past the chunk numbers at 360$/],
  ['lines', /^\d+ lines: the last would stand at \d+ px, \d+ px above the question, where the page keeps two lines between them$/],
  ['questions', /^the questions are .*: a list of one or more pairs, each a question and the number of the chunk that answers it$/],
  ['question', /^question \d+ is .*: a question is printable characters with no space at either end$/],
  ['long page', /^(the practice page is .+: the practice page is text|line \d+ of the practice page is .+: it is printable characters, as the page is)$/],
  ['practice lines', /^the practice page is \d+ lines: the practice line is drawn for a page of 999999 lines at most, whose three counts end it by 840\.7 px$/],
  ['paragraphs', /^\d+ paragraphs?: the four stretches of reading end at paragraphs 1, 2, 4 and 5, so the page has five$/],
  ['wanted', /^question \d+ wants chunk \d+: the page has five chunks, numbered 0 to 4$/],
  ['end', /^the page goes on for \d+ lines? after its last paragraph: the reading ends at the last paragraph$/],
  ['first', /^the page opens with a paragraph: the first stretch appends headings until the first paragraph gets a copy of the list$/],
  ['appends', /^the heading .+ closes .+ before the first paragraph: the first stretch only appends$/],
  ['second', /^\d+ lines? between the first two paragraphs: the second stretch is one heading and the paragraph that gets its copy$/],
  ['deletes', /^the heading .+ after the first paragraph closes nothing: the caption says it first deletes what is open at its level or deeper$/],
  ['third', /^the third paragraph follows the second: the third stretch opens with a heading$/],
  ['at once', /^the heading .+ closes \d+ headings?: the caption says it closes two or more at once$/],
  ['under', /^the heading .+ at level \d+ closes .+ before the fourth paragraph: the caption says the paragraphs under .+ get paths that start .+$/],
  ['fourth', /^(the fifth paragraph follows the fourth: the last stretch opens with a heading|the heading .+ after the fourth paragraph has level \d+: the caption says it closes everything that was open, as a heading of level 1 does)$/],
  ['pace', /^the (first|second|third|last) stretch is \d+ lines: in its step of [\d.]+ s the bar would come to a line [\d.]+ s after the one before, sooner than the 0\.7 s a heading's title takes to reach the list$/],
  ['ask', /^the first question shares at most \d+ words? with the text of a chunk, chunks [\d and]+ share that many, and chunk \d+ answers it: the captions say /],
  ['one word', /^the texts of chunks \d+ and \d+ differ in \d+ and \d+ words: the caption says the two differ in one word$/],
  ['apart', /^the paths of chunks \d+ and \d+ are .+ and .+: the captions tell the two apart by the second heading of each path alone, under a last heading they share$/],
  ['topic', /^the two chunks are under .+: the caption calls them the chunks about a heading it knows in the singular: /],
  ['about', /^\d+ chunks have .+ in their paths: the captions speak of the two chunks about \w+, the two that differ in one word$/],
  ['with path', /^with its path the first question gets chunk \d+, which shares \d+ words?, and chunk \d+ shares \d+: the captions say /],
  ['all', /^with the path question \d+ gets chunk \d+, and chunk \d+ answers it: the caption says all of them are right with the path in front$/],
  ['lucky', /^no question that the text alone gets right is won by a tie: the caption counts those that only the order of the page decided, one or more$/],
  ['practice', /^the practice page gives \d+ chunks? for its \d+ lines? of text: the caption says joining the lines of a paragraph gives fewer chunks than one for each line$/],
  ['list', /^the list path = \[.*\] is \d+ characters, which end at [\d.]+ px, past 872$/],
  ['did', /^the line of what the heading .+ did is \d+ characters, which end at [\d.]+ px, past 872$/],
  ['chunk path', /^the path of chunk \d+ is \d+ characters, which end at [\d.]+ px, under the box of the scores at 757\.5$/],
  ['question line', /^the line of the first question is \d+ characters, which end at [\d.]+ px, past 872$/],
  ['tally line', /^the line of the picks is \d+ characters, which end at [\d.]+ px, past 872$/],
  ['captions pace', /^a caption would be read at [\d.]+ characters a second, more than the 60 the captions keep to$/],
];
const keyOf = (text) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(text));
  assert.equal(found.length, 1, `one limit names: ${text}`);
  return found[0][0];
};

const FURTHER_CAPTIONS = [
  [
    "A help page of 13 lines: 8 headings and 5 paragraphs. A heading starts with one # for each level.",
    "What shipped made one chunk of each paragraph and threw the headings away. Now the two chunks about returns differ in one word: 30 or 14.",
    "Read the page from the top and keep the open headings in a list. Each heading is appended, and the first paragraph gets a copy of the list: Orders, Shoes, Returns.",
    "The heading Sizes has level 3, so it first deletes what is open at level 3 or deeper: Returns. Then it is appended, and the next paragraph gets its copy.",
    "The heading Bags has level 2, and it closes 2 headings at once: Shoes and Sizes. The paragraphs under it get paths that start Orders, Bags.",
    "The heading Account has level 1 and closes everything that was open. The last paragraph gets Account, Email.",
    "Ask: How long do returns of bags take? The text alone shares 1 word with both return chunks, and the first wins: the wrong one, under the heading Shoes. With its path, the chunk under Bags shares 2.",
    "Over all 4 questions the text alone finds 3, and 1 of those only by a tie that the order of the page decided. With the path in front, all 4 are right.",
    "Practice variation: join the lines of one paragraph into one chunk. A page of 8 lines then gives 2 chunks, where one chunk for each line makes 4.",
  ],
  [
    "A help page of 14 lines: 9 headings and 5 paragraphs. A heading starts with one # for each level.",
    "What shipped made one chunk of each paragraph and threw the headings away. Now the two chunks about pickup differ in one word: 9 or 11.",
    "Read the page from the top and keep the open headings in a list. Each heading is appended, and the first paragraph gets a copy of the list: Shop, Canada, Groceries, Delivery.",
    "The heading Pickup has level 4, so it first deletes what is open at level 4 or deeper: Delivery. Then it is appended, and the next paragraph gets its copy.",
    "The heading Mexico has level 2, and it closes 3 headings at once: Canada, Groceries and Pickup. The paragraphs under it get paths that start Shop, Mexico.",
    "The heading Help has level 1 and closes everything that was open. The last paragraph gets Help.",
    "Ask: What time does pickup open for Mexico? The text alone shares 1 word with both pickup chunks, and the first wins: the wrong one, under the heading Canada. With its path, the chunk under Mexico shares 2.",
    "Over all 5 questions the text alone finds 4, and 2 of those only by a tie that the order of the page decided. With the path in front, all 5 are right.",
    "Practice variation: join the lines of one paragraph into one chunk. A page of 11 lines then gives 3 chunks, where one chunk for each line makes 5.",
  ],
];

// The lesson's own captions and finished picture as published, before the further inputs.
const PUBLISHED = [
  "A help page of 14 lines: 9 headings and 5 paragraphs. A heading starts with one # for each level.",
  "What shipped made one chunk of each paragraph and threw the headings away. Now the two chunks about refunds differ in one word: 10 or 5.",
  "Read the page from the top and keep the open headings in a list. Each heading is appended, and the first paragraph gets a copy of the list: Billing, United States, Refunds.",
  "The heading Invoices has level 3, so it first deletes what is open at level 3 or deeper: Refunds. Then it is appended, and the next paragraph gets its copy.",
  "The heading Europe has level 2, and it closes 2 headings at once: United States and Invoices. The paragraphs under it get paths that start Billing, Europe.",
  "The heading Access has level 1 and closes everything that was open. The last paragraph gets Access, Password.",
  "Ask: How long do refunds take in Europe? The text alone shares 1 word with both refund chunks, and the first wins: the wrong one, under the heading United States. With its path, the chunk under Europe shares 2.",
  "Over all 5 questions the text alone finds 3, and 2 of those only by a tie that the order of the page decided. With the path in front, all 5 are right.",
  "Practice variation: join the lines of one paragraph into one chunk. A page of 9 lines then gives 3 chunks, where one chunk for each line makes 4.",
];
const PUBLISHED_TEXTS = [
  ["every chunk keeps the list of headings that is open above its paragraph",28,36,"#e9edf6"],
  ["the page",28,58,"#9aa5bd"],
  ["# Billing",40,76,"#9aa5bd"],
  ["## United States",40,93,"#9aa5bd"],
  ["### Refunds",40,110,"#9aa5bd"],
  ["Refunds reach your card within 10 working days.",40,127,"#e9edf6"],
  ["### Invoices",40,144,"#9aa5bd"],
  ["Invoices are issued on day 1 of each month.",40,161,"#e9edf6"],
  ["## Europe",40,178,"#9aa5bd"],
  ["### Refunds",40,195,"#9aa5bd"],
  ["Refunds reach your card within 5 working days.",40,212,"#e9edf6"],
  ["### Invoices",40,229,"#9aa5bd"],
  ["Invoices are issued on day 28 of each month.",40,246,"#e9edf6"],
  ["# Access",40,263,"#62d98a"],
  ["## Password",40,280,"#62d98a"],
  ["Reset your password from the sign-in page.",40,297,"#e9edf6"],
  ["the open headings",360,58,"#9aa5bd"],
  ["path = [\"Access\", \"Password\"]",360,76,"#62d98a"],
  ["level 2: del path[1:] takes out nothing; append adds Password",360,93,"#9aa5bd"],
  ["0",360,145,"#9aa5bd"],
  ["Billing > United States > Refunds:",384,130,"#62d98a"],
  ["Refunds reach your card within 10 working days.",384,145,"#e9edf6"],
  ["1",360,179,"#9aa5bd"],
  ["Billing > United States > Invoices:",384,164,"#62d98a"],
  ["Invoices are issued on day 1 of each month.",384,179,"#e9edf6"],
  ["2",360,213,"#9aa5bd"],
  ["Billing > Europe > Refunds:",384,198,"#62d98a"],
  ["Refunds reach your card within 5 working days.",384,213,"#e9edf6"],
  ["3",360,247,"#9aa5bd"],
  ["Billing > Europe > Invoices:",384,232,"#62d98a"],
  ["Invoices are issued on day 28 of each month.",384,247,"#e9edf6"],
  ["4",360,281,"#9aa5bd"],
  ["Access > Password:",384,266,"#62d98a"],
  ["Reset your password from the sign-in page.",384,281,"#e9edf6"],
  ["alone",770,112,"#f0b94b"],
  ["with path",840,112,"#62d98a"],
  ["1",770,141,"#e9edf6"],
  ["0",770,175,"#9aa5bd"],
  ["1",770,209,"#9aa5bd"],
  ["0",770,243,"#9aa5bd"],
  ["0",770,277,"#9aa5bd"],
  ["1",840,141,"#9aa5bd"],
  ["0",840,175,"#9aa5bd"],
  ["2",840,209,"#e9edf6"],
  ["1",840,243,"#9aa5bd"],
  ["0",840,277,"#9aa5bd"],
  ["question: How long do refunds take in Europe?   words shared with each chunk are on the right",28,332,"#e9edf6"],
  ["the text alone: 2 chunks share 1 word each, the first of them wins, and chunk 0 is the wrong one",28,350,"#f0b94b"],
  ["with its path: chunk 2 shares 2 words, more than any other, and it is the one that answers",28,368,"#62d98a"],
  ["the 5 questions get chunks 0 1 0 1 4 from the text alone, and 2 3 0 1 4 with the path",28,394,"#e9edf6"],
  ["3 of 5 right from the text alone, 5 of 5 with the path in front",28,412,"#62d98a"],
  ["practice: join the lines of a paragraph into one chunk: 9 lines make 3 chunks, where a chunk for each line makes 4",28,436,"#f0b94b"],
  ["a pick that is not the chunk that answers",58,463,"#9aa5bd"],
  ["two chunks that differ in one word once the headings are gone",408,463,"#9aa5bd"],
];
const PUBLISHED_RECTS = [
  [0,0,900,486,"#0d1119"],
];
const PUBLISHED_STROKES = [
  [378.5,133.5,338,17,"#f0b94b"],
  [378.5,201.5,338,17,"#f0b94b"],
  [757.5,127.5,25,19,"#e2606c"],
  [827.5,195.5,25,19,"#62d98a"],
  [28.5,452.5,21,12,"#e2606c"],
  [378.5,452.5,21,12,"#f0b94b"],
];
const PUBLISHED_PATHS = [];

test('the further inputs replay what the Python solution traces, and their chunks, paths and scores are those of a reading done apart from the model', () => {
  assert.equal(alternates.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { trace: built, data: input } = replay;
    assert.deepEqual(built, replay.stored, `${replay.label}: the trace is Python's`);
    const study = studyOf(input);
    assert.deepEqual(built.lines.map((line) => [line.text, line.path, line.level ?? null, line.chunk ?? null]),
      study.lines.map((line) => [line.text, line.path, line.level ?? null, line.chunk ?? null]), `${replay.label}: every line, and the path after it`);
    assert.deepEqual(built.chunks, study.chunks.map((chunk) => ({ path: chunk.path, text: chunk.text, headed: headedText(chunk) })), `${replay.label}: the chunks`);
    assert.deepEqual(built.questions, study.questions.map((entry) => ({ text: entry.text, wanted: entry.wanted, plain: { scores: entry.plain, pick: entry.plainPick },
      headed: { scores: entry.headed, pick: entry.headedPick } })), `${replay.label}: every question scored both ways`);
    assert.deepEqual(built.right, { plain: study.rightPlain, headed: study.rightHeaded });
    const wordsIn = (text) => text.split(' ').filter(Boolean).length;
    assert.deepEqual(built.words, { text: study.chunks.reduce((sum, chunk) => sum + wordsIn(chunk.text), 0), path: study.chunks.reduce((sum, chunk) => sum + wordsIn(chunk.path.join(' ')), 0) });
    assert.deepEqual(built.practice, study.practice, `${replay.label}: the practice answer`);
  }
  assert.deepEqual(alternates.map(captionsOf), FURTHER_CAPTIONS);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(captionsOf(lessonReplay), PUBLISHED);
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  const round = (value) => Math.round(value * 100) / 100;
  assert.deepEqual(end.texts.map((item) => [item.text, round(item.x), round(item.y), item.color]), PUBLISHED_TEXTS);
  assert.deepEqual(end.rects.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_RECTS);
  assert.deepEqual(end.strokes.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_STROKES);
  assert.deepEqual(end.paths.map((item) => [item.kind, ...item.box.map(round), item.color]), PUBLISHED_PATHS);
});

test("each further input is another page than the lesson's: its size, its twins, the heading that closes several, its picks and its practice", () => {
  const features = (replay) => {
    const study = studyOf(replay.data);
    const { lines, chunks, asked, wrong, wanted, stretches, practice } = study;
    const third = lines[stretches[2][0]];
    return { size: `${lines.length} lines, ${lines.filter((line) => line.level).length} headings, ${Math.max(...lines.map((line) => line.path.length))} deep`,
      twins: `${asked.plainPick} and ${asked.wanted}`, topic: wanted.path.at(-1), differ: `${onlyIn(wrong.text, wanted.text)} or ${onlyIn(wanted.text, wrong.text)}`,
      apart: `${wrong.path[1]} or ${wanted.path[1]}`, closes: `${third.opened} closes ${third.closed.join(', ')}`, last: chunks[4].path.join(' > '),
      picks: study.questions.map((entry) => entry.plainPick).join(' '), right: `${study.rightPlain} of ${study.questions.length}`,
      practice: `${practice.lines} lines, ${practice.perLine} chunks a line, ${practice.chunks.length} joined` };
  };
  const [own, second, third] = [lessonReplay, ...further()].map(features);
  assert.deepEqual(own, { size: '14 lines, 9 headings, 3 deep', twins: '0 and 2', topic: 'Refunds', differ: '10 or 5', apart: 'United States or Europe',
    closes: 'Europe closes United States, Invoices', last: 'Access > Password', picks: '0 1 0 1 4', right: '3 of 5', practice: '9 lines, 4 chunks a line, 3 joined' });
  assert.deepEqual(second, { size: '13 lines, 8 headings, 3 deep', twins: '0 and 3', topic: 'Returns', differ: '30 or 14', apart: 'Shoes or Bags',
    closes: 'Bags closes Shoes, Sizes', last: 'Account > Email', picks: '0 0 1 4', right: '3 of 4', practice: '8 lines, 4 chunks a line, 2 joined' });
  assert.deepEqual(third, { size: '14 lines, 9 headings, 4 deep', twins: '1 and 3', topic: 'Pickup', differ: '9 or 11', apart: 'Canada or Mexico',
    closes: 'Mexico closes Canada, Groceries, Pickup', last: 'Help', picks: '1 1 0 2 4', right: '4 of 5', practice: '11 lines, 5 chunks a line, 3 joined' });
  const differing = (one, other) => Object.keys(one).filter((key) => one[key] !== other[key]).length;
  assert.deepEqual([Object.keys(own).length, differing(own, second), differing(own, third), differing(second, third)], [10, 10, 10, 10], 'each differs from the others in every feature');
});

test('each further input states what was measured in its captions, at a reading pace, and what they claim holds of its page', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { data: input } = replay;
    assert.deepEqual(captionsOf(replay), captionsFor(input), `${replay.label}: the captions`);
    const { lines, chunks, questions, asked, wrong, wanted, stretches, practice } = studyOf(input);
    const label = replay.label;
    // The two chunks about the topic, and only they, are under it, and they differ in one word each way.
    const topic = wanted.path.at(-1);
    assert.ok(Object.hasOwn(TOPIC_NAMES, topic) && wrong.path.at(-1) === topic, `${label}: the twins share a last heading the captions name`);
    assert.deepEqual(chunks.flatMap((chunk, number) => (chunk.path.includes(topic) ? [number] : [])), [asked.plainPick, asked.wanted], `${label}: only the twins are under ${topic}`);
    assert.deepEqual([onlyIn(wrong.text, wanted.text).length, onlyIn(wanted.text, wrong.text).length], [1, 1], `${label}: the twins differ in one word`);
    assert.ok(wrong.path.length === wanted.path.length && wrong.path.length >= 3 && wrong.path[1] !== wanted.path[1]
      && wrong.path.every((title, index) => index === 1 || title === wanted.path[index]), `${label}: the second headings alone tell the twins apart`);
    // The four stretches: the first only appends, the second deletes, the third closes two or more at once and holds
    // the paragraphs under it, and the fourth opens with a heading of level 1 that closes everything.
    const [[, firstEnd], [secondFrom, secondEnd], [thirdFrom, thirdEnd], [fourthFrom, fourthEnd]] = stretches;
    assert.ok(lines.slice(0, firstEnd).every((line) => line.level && !line.closed.length), `${label}: the first stretch only appends`);
    assert.ok(secondEnd === secondFrom + 1 && lines[secondFrom].level && lines[secondFrom].closed.length >= 1, `${label}: the second stretch is a heading that deletes, and a paragraph`);
    const third = lines[thirdFrom];
    assert.ok(third.level && third.closed.length >= 2, `${label}: the third stretch opens with a heading that closes two or more at once`);
    assert.ok(lines.slice(thirdFrom + 1, thirdEnd).every((line) => !line.level || line.level > third.level), `${label}: nothing closes it before the fourth paragraph`);
    assert.ok([chunks[2], chunks[3]].every((chunk) => third.path.every((title, index) => chunk.path[index] === title)), `${label}: the paragraphs under it get paths that start ${third.path}`);
    const fourth = lines[fourthFrom];
    assert.ok(fourth.level === 1 && fourthEnd === lines.length - 1, `${label}: the last stretch opens with a heading of level 1 and ends the page`);
    assert.deepEqual(fourth.closed, lines[fourthFrom - 1].path, `${label}: it closes everything that was open`);
    // The question: the text alone shares one word with both twins and no more with any chunk, and the first of the
    // two wins though it is the wrong one; with its path the twin that answers shares more than any other chunk.
    assert.deepEqual([Math.max(...asked.plain), asked.plain.flatMap((score, number) => (score === 1 ? [number] : []))], [1, [asked.plainPick, asked.wanted]], `${label}: the text alone`);
    assert.ok(asked.plainPick < asked.wanted, `${label}: the wrong twin comes first`);
    assert.ok(asked.headed[asked.wanted] >= 2 && asked.headed.filter((score) => score >= asked.headed[asked.wanted]).length === 1, `${label}: with the path`);
    assert.ok(questions.every((entry) => entry.headedPick === entry.wanted), `${label}: every question gets its chunk with the path`);
    assert.ok(practice.chunks.length < practice.perLine, `${label}: joining the lines gives fewer chunks`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption));
    }
  }
});

test('each further input keeps the published steps and their lengths, and reads its page in four stretches at a pace that can be followed', () => {
  const stepsOf = (replay) => replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]);
  for (const replay of further()) {
    assert.deepEqual(stepsOf(replay), stepsOf(lessonReplay), `${replay.label}: the same nine steps, as long as the lesson's`);
    const walks = walksOf(replay);
    assert.deepEqual(walks.map((beat) => [beat.from, beat.to]), studyOf(replay.data).stretches, `${replay.label}: the stretches end at paragraphs 1, 2, 4 and 5`);
    assert.equal(replay.timeline.readAt.length, replay.trace.lines.length);
    replay.timeline.readAt.forEach((at, index) => {
      const walk = walks.find((beat) => index >= beat.from && index <= beat.to);
      assert.ok(at >= walk.start + 0.4 && at + 0.3 <= walk.start + walk.duration - 0.5, `${replay.label}: line ${index} is read inside its beat, with time left to look`);
      if (index) assert.ok(at - replay.timeline.readAt[index - 1] >= 0.7, `${replay.label}: line ${index} follows the one before at a pace that can be read`);
    });
  }
});

test('each further input reads its page one line at a time; the list of open headings follows it, and each heading does what the reading apart from the model says', () => {
  for (const replay of further()) {
    const { trace: built, timeline: laid } = replay;
    const study = studyOf(replay.data);
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.scene(t);
      const reads = at.lines.map((line) => line.read);
      for (let index = 1; index < reads.length; index += 1) assert.ok(reads[index - 1] >= reads[index], `${replay.label}: in order at ${t}`);
      assert.ok(reads.filter((value) => value > 0 && value < 1).length <= 1, `${replay.label}: one line at a time at ${t}`);
      const done = reads.filter((value) => value === 1).length;
      assert.deepEqual(at.path, done ? study.lines[done - 1].path : [], `${replay.label}: the list at ${t} is the path after the last line that was read`);
      assert.deepEqual(at.lines.flatMap((line, index) => (line.open ? [index] : [])), done ? study.lines[done - 1].openLines : [], `${replay.label}: the green headings at ${t} are those of the list`);
      assert.ok(at.lines.filter((line) => line.current).length <= 1);
      at.chunks.forEach((chunk) => assert.equal(chunk.pathAlpha, at.lines[study.chunks[chunk.number].line].read, `${replay.label}: a chunk gets its path when its paragraph is read`));
      if (done && built.lines.slice(0, done).some((line) => line.level)) {
        const last = study.lines.slice(0, done).findLast((line) => line.level);
        assert.deepEqual([at.op.level, at.op.closed, at.op.opened], [last.level, last.closed, last.opened], `${replay.label}: what the last heading read did, at ${t}`);
      }
    }
    assert.equal(replay.scene(walksOf(replay)[0].start + 0.2).lines.some((line) => line.current), false, `${replay.label}: nothing is being read before the first line`);
  }
});

test('each further input: what shipped comes first, the question waits for the page, and every sampled moment is consistent and only adds', () => {
  for (const replay of further()) {
    const { trace: built, timeline: laid } = replay;
    const asked = built.questions[0];
    const intro = replay.beatOf('intro');
    const early = replay.scene(intro.start + intro.duration - 0.01);
    assert.ok(early.lines.every((line) => line.shown === 1) && early.chunks.every((chunk) => chunk.textAlpha === 0 && chunk.pathAlpha === 0), `${replay.label}: the page first`);
    const shipped = replay.beatOf('shipped');
    const sent = replay.scene(shipped.start + shipped.duration - 0.01);
    assert.ok(sent.chunks.every((chunk) => chunk.textAlpha === 1 && chunk.pathAlpha === 0), `${replay.label}: the chunks that shipped are text alone`);
    assert.deepEqual(sent.chunks.filter((chunk) => chunk.twin === 1).map((chunk) => chunk.number), [asked.plain.pick, asked.wanted], `${replay.label}: the two twins are marked`);
    const question = replay.beatOf('question');
    const middle = replay.scene(question.start + 2.0);
    assert.deepEqual([middle.question.plainAlpha, middle.question.headedAlpha], [1, 0], `${replay.label}: the text alone is scored first`);
    let before = null;
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.scene(t);
      if (at.question.alpha > 0) assert.ok(at.lines.every((line) => line.read === 1), `${replay.label}: the question waits for the page at ${t}`);
      assert.ok(at.question.plainAlpha >= at.question.headedAlpha && at.question.alpha >= at.question.plainAlpha, `${replay.label}: the text alone is scored first at ${t}`);
      if (at.tally.alpha > 0) assert.equal(at.question.headedAlpha, 1);
      assert.ok(at.caption.length > 20);
      assert.deepEqual([at.lines.length, at.chunks.length], [built.lines.length, 5]);
      const values = [...at.lines.flatMap((line) => [line.shown, line.read]), ...at.chunks.flatMap((chunk) => [chunk.textAlpha, chunk.pathAlpha, chunk.twin, chunk.fly, chunk.copy]),
        at.question.alpha, at.question.plainAlpha, at.question.headedAlpha, at.tally.alpha, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t}`));
      at.chunks.forEach((chunk) => { if (chunk.pathAlpha > 0) assert.equal(chunk.textAlpha, 1, `${replay.label}: a chunk has its text before it gets its path at ${t}`); });
      if (at.lines.some((line) => line.read > 0)) assert.ok(at.lines.every((line) => line.shown === 1), `${replay.label}: the page is complete before it is read at ${t}`);
      before = values;
    }
  }
});

test('each further input drops in the lines of its page one after another, flies the text of each paragraph to its chunk, and grows the box of each twin across it', () => {
  for (const replay of further()) {
    const { trace: built, timeline: laid } = replay;
    const heights = built.lines.map(() => []);
    const firsts = built.lines.map(() => Infinity);
    for (const t of momentsOf(laid, 'intro', 0.02)) {
      const texts = visible(drawnFor(replay, t));
      built.lines.forEach((line, index) => {
        const item = texts.find((candidate) => candidate.text === line.text && within(candidate.x, PAGE_X) && candidate.y <= lineY(index) + 1e-9 && candidate.y >= lineY(index) - DROP - 1e-9);
        if (item) { heights[index].push(item.y); firsts[index] = Math.min(firsts[index], t); }
      });
    }
    heights.forEach((seen, index) => {
      rising(seen, `${replay.label}: line ${index}`);
      assert.ok(distinct(seen) >= 5 && within(seen.at(-1), lineY(index)), `${replay.label}: line ${index} is seen dropping into place`);
      if (index) assert.ok(firsts[index] > firsts[index - 1], `${replay.label}: line ${index} comes after line ${index - 1}`);
    });
    let left = -Infinity;
    built.chunks.forEach((chunk, number) => {
      const line = built.lines.findIndex((each) => each.chunk === number);
      const from = [PAGE_X, lineY(line)];
      const to = [CHUNK_X, CHUNK_Y + number * CHUNK_STEP + 15];
      const shares = [];
      let first = Infinity;
      for (const t of momentsOf(laid, 'shipped', 0.02)) {
        for (const item of visible(drawnFor(replay, t)).filter((candidate) => candidate.text === chunk.text && candidate.x > PAGE_X + 1e-6)) {
          shares.push(shareOf(item, from, to, `${replay.label}: chunk ${number}`));
          first = Math.min(first, t);
        }
      }
      rising(shares, `${replay.label}: chunk ${number}`);
      assert.ok(distinct(shares) >= 8 && within(shares.at(-1), 1), `${replay.label}: chunk ${number} is seen travelling from line ${line} to its place`);
      assert.ok(first > left, `${replay.label}: chunk ${number} leaves after chunk ${number - 1}`);
      left = first;
    });
    const twins = [built.questions[0].plain.pick, built.questions[0].wanted];
    for (const number of twins) {
      const widths = [];
      for (const t of momentsOf(laid, 'shipped', 0.02)) {
        const box = drawnFor(replay, t).strokes.find((item) => item.color === COLOR.amber && within(item.x, CHUNK_X - 5.5) && within(item.y, CHUNK_Y + number * CHUNK_STEP + 3.5));
        if (box) widths.push(box.w);
      }
      rising(widths, `${replay.label}: the box of chunk ${number}`);
      assert.ok(distinct(widths) >= 8 && within(widths.at(-1), 338), `${replay.label}: the box of chunk ${number} is seen growing across it`);
    }
    const boxed = drawnFor(replay, replay.beatOf('shipped').start + replay.beatOf('shipped').duration - 0.01).strokes
      .filter((item) => item.color === COLOR.amber && within(item.x, CHUNK_X - 5.5) && item.h === 17).map((item) => (item.y - 3.5 - CHUNK_Y) / CHUNK_STEP);
    assert.deepEqual(boxed, twins, `${replay.label}: only the twins are boxed (the key's amber box is 12 px high)`);
  }
});

test('each further input slides the bar down its page, flies the title of each heading into the list while what it closes falls out, and drops in what it did', () => {
  for (const replay of further()) {
    const { timeline: laid } = replay;
    const study = studyOf(replay.data);
    laid.readAt.forEach((at, index) => {
      const ys = moments(at, at + 0.36).map((t) => drawnFor(replay, t).rects.find((item) => item.color === COLOR.cell && item.w === 306)).filter(Boolean).map((bar) => bar.y + 12);
      rising(ys, `${replay.label}: the bar to line ${index}`);
      assert.ok(distinct(ys) >= 5 && within(ys.at(-1), lineY(index), 0.5) && ys[0] >= (index ? lineY(index - 1) : lineY(0) - DROP) - 1e-9,
        `${replay.label}: the bar is seen moving to line ${index} from ${index ? `line ${index - 1}` : 'just above it'}`);
    });
    study.lines.forEach((line, index) => {
      if (!line.level) return;
      const before = index ? study.lines[index - 1].path : [];
      const kept = before.slice(0, line.level - 1);
      const from = [PAGE_X + line.level * CHAR, lineY(index)];
      const to = [RIGHT + (listOf(kept).length - 1 + (kept.length ? 2 : 0)) * CHAR, LIST_Y];
      // Where each title of the list stands: after "path = [", each in quotes and a comma and a space apart.
      const xs = [];
      let x = RIGHT + 'path = ['.length * CHAR;
      for (const title of before) { xs.push(x); x += (title.length + 4) * CHAR; }
      const shares = [];
      const falls = line.closed.map(() => []);
      const said = [];
      const start = laid.readAt[index] + 0.3;
      for (const t of moments(start, start + 0.42)) {
        const texts = visible(drawnFor(replay, t));
        const titles = texts.filter((item) => item.text === `"${line.opened}"` && onWay(item, from, to));
        assert.ok(titles.length <= 1);
        if (titles.length) shares.push(shareOf(titles[0], from, to, `${replay.label}: ${line.opened}`));
        line.closed.forEach((title, k) => {
          const item = texts.find((candidate) => candidate.text === `"${title}"` && within(candidate.x, xs[line.level - 1 + k], 1e-6) && candidate.y > LIST_Y + 1e-6);
          if (item) falls[k].push(item.y);
        });
        const did = texts.find((item) => item.text === didOf(line) && within(item.x, RIGHT));
        if (did) said.push(did.y);
      }
      rising(shares, `${replay.label}: ${line.opened}`);
      assert.ok(distinct(shares) >= 5 && shares.at(-1) > 0.95, `${replay.label}: ${line.opened} (line ${index}) is seen going into the list`);
      falls.forEach((seen, k) => {
        rising(seen, `${replay.label}: ${line.closed[k]} falling out`);
        assert.ok(distinct(seen) >= 4, `${replay.label}: ${line.closed[k]} is seen falling out of the list when line ${index} is read`);
      });
      rising(said, `${replay.label}: what line ${index} did`);
      assert.ok(distinct(said) >= 5 && within(said.at(-1), 93), `${replay.label}: what line ${index} did drops in`);
      assert.ok(drawnFor(replay, start + 0.45).texts.some((item) => item.text === listOf(line.path) && within(item.y, LIST_Y)), `${replay.label}: the list then reads the path after line ${index}`);
    });
  }
});

test('each further input copies the list down to each chunk as its paragraph is read, scores its first question down each column, and drops in the lines of the question, the tally and the practice', () => {
  // best keeps the first of the highest: the chunks where its pick changes
  const stopsOf = (scores) => scores.reduce((stops, score, n) => (n && score <= scores[stops.at(-1)] ? stops : [...stops, n]), []);
  const stops = [];
  for (const replay of further()) {
    const { trace: built, timeline: laid } = replay;
    built.chunks.forEach((chunk, number) => {
      const at = laid.readAt[built.lines.findIndex((each) => each.chunk === number)];
      const from = [RIGHT, LIST_Y];
      const to = [CHUNK_X, CHUNK_Y + number * CHUNK_STEP];
      const shares = moments(at, at + 0.52).map((t) => visible(drawnFor(replay, t)).find((item) => item.text === `${chunk.path.join(' > ')}:` && onWay(item, from, to))).filter(Boolean)
        .map((item) => shareOf(item, from, to, `${replay.label}: the copy for chunk ${number}`));
      rising(shares, `${replay.label}: the copy for chunk ${number}`);
      assert.ok(distinct(shares) >= 5 && within(shares.at(-1), 1), `${replay.label}: the copy for chunk ${number} is seen arriving`);
    });
    const asked = built.questions[0];
    for (const [which, x, color, line, rest] of [['plain', ALONE_X, asked.plain.pick === asked.wanted ? COLOR.amber : COLOR.red, 'the text alone:', 350], ['headed', PATH_X, COLOR.green, 'with its path:', 368]]) {
      const { scores, pick } = asked[which];
      const firsts = scores.map(() => Infinity);
      const rows = [];
      const ys = [];
      let colored = Infinity;
      let result = Infinity;
      for (const t of momentsOf(laid, 'question', 0.02)) {
        const drawn = drawnFor(replay, t);
        const texts = visible(drawn);
        scores.forEach((score, number) => {
          const y = CHUNK_Y + number * CHUNK_STEP + 11;
          if (texts.some((item) => within(item.x, x) && item.text === String(score) && item.y <= y + 1e-9 && item.y >= y - DROP - 1e-9)) firsts[number] = Math.min(firsts[number], t);
        });
        const box = drawn.strokes.find((item) => within(item.x, x - 12.5) && item.w === 25);
        if (box) {
          rows.push((box.y + 2.5 - CHUNK_Y) / CHUNK_STEP);
          if (box.color === color) colored = Math.min(colored, t);
          else assert.equal(box.color, COLOR.dim, `${replay.label}, ${which}: the box takes its color only when the column is done`);
        }
        const said = texts.find((item) => item.text.startsWith(line));
        if (said) { ys.push(said.y); result = Math.min(result, t); }
      }
      firsts.forEach((first, number) => number && assert.ok(first > firsts[number - 1], `${replay.label}, ${which}: chunk ${number} is scored after chunk ${number - 1}`));
      rising(rows, `${replay.label}, ${which}: the box`);
      const rests = rows.filter((row) => Math.abs(row - Math.round(row)) < 1e-6).map(Math.round).filter((row, k, all) => !k || row !== all[k - 1]);
      assert.deepEqual(rests, stopsOf(scores), `${replay.label}, ${which}: the box stands on each new best, and nowhere else`);
      assert.equal(rests.at(-1), pick, `${replay.label}, ${which}: and it ends on the pick of best`);
      assert.ok(colored > Math.max(...firsts) && result >= colored - 1e-9, `${replay.label}, ${which}: the verdict comes after the last chunk is scored, and the result with it`);
      rising(ys, `${replay.label}, ${which}: the result`);
      assert.ok(distinct(ys) >= 5 && within(ys.at(-1), rest), `${replay.label}, ${which}: the result drops into place`);
    }
    stops.push([stopsOf(asked.plain.scores), stopsOf(asked.headed.scores)]);
    const n = built.questions.length;
    for (const [kind, start, rest] of [['question', `question: ${asked.text}`, 332], ['tally', `the ${n} questions get chunks`, 394], ['tally', `${built.right.plain} of ${n} right`, 412], ['practice', 'practice: join the lines', 436]]) {
      const heights = [];
      for (const t of momentsOf(laid, kind, 0.02)) {
        const item = visible(drawnFor(replay, t)).find((candidate) => candidate.text.startsWith(start));
        if (item) heights.push(item.y);
      }
      rising(heights, `${replay.label}: ${start}`);
      assert.ok(distinct(heights) >= 5 && within(heights.at(-1), rest), `${replay.label}: ${start}: the line drops into place`);
    }
  }
  assert.deepEqual(stops, [[[0], [0, 3]], [[0, 1], [0, 1, 3]]], 'in the shop the box stays on chunk 0 alone and moves to chunk 3 with the path; in the grocer it moves to chunk 1 alone, and on to chunk 3 with the path');
});

// Every text of the finished picture where it stands, in its color, written here from the page alone.
const finishedTextsFor = (input) => {
  const study = studyOf(input);
  const { lines, chunks, questions, asked, practice } = study;
  const n = questions.length;
  const last = lines.findLast((line) => line.level);
  const finalOpen = lines.at(-1).openLines;
  const tied = asked.plain.filter((score) => score === asked.plain[asked.plainPick]).length;
  return [
    ['every chunk keeps the list of headings that is open above its paragraph', LEFT, 36, COLOR.ink], ['the page', LEFT, 58, COLOR.dim],
    ...lines.map((line, index) => [line.text, PAGE_X, lineY(index), line.level ? (finalOpen.includes(index) ? COLOR.green : COLOR.dim) : COLOR.ink]),
    ['the open headings', RIGHT, 58, COLOR.dim], [listOf(lines.at(-1).path), RIGHT, LIST_Y, COLOR.green], [didOf(last), RIGHT, 93, COLOR.dim],
    ...chunks.flatMap((chunk, number) => [[String(number), RIGHT, CHUNK_Y + number * CHUNK_STEP + 15, COLOR.dim],
      [`${chunk.path.join(' > ')}:`, CHUNK_X, CHUNK_Y + number * CHUNK_STEP, COLOR.green], [chunk.text, CHUNK_X, CHUNK_Y + number * CHUNK_STEP + 15, COLOR.ink]]),
    ['alone', ALONE_X, 112, COLOR.amber], ['with path', PATH_X, 112, COLOR.green],
    ...asked.plain.map((score, number) => [String(score), ALONE_X, CHUNK_Y + number * CHUNK_STEP + 11, number === asked.plainPick ? COLOR.ink : COLOR.dim]),
    ...asked.headed.map((score, number) => [String(score), PATH_X, CHUNK_Y + number * CHUNK_STEP + 11, number === asked.headedPick ? COLOR.ink : COLOR.dim]),
    [`question: ${asked.text}   words shared with each chunk are on the right`, LEFT, 332, COLOR.ink],
    [`the text alone: ${tied} chunks share ${asked.plain[asked.plainPick]} word each, the first of them wins, and chunk ${asked.plainPick} is the wrong one`, LEFT, 350, COLOR.amber],
    [`with its path: chunk ${asked.headedPick} shares ${asked.headed[asked.headedPick]} words, more than any other, and it is the one that answers`, LEFT, 368, COLOR.green],
    [`the ${n} questions get chunks ${questions.map((entry) => entry.plainPick).join(' ')} from the text alone, and ${questions.map((entry) => entry.headedPick).join(' ')} with the path`, LEFT, 394, COLOR.ink],
    [`${study.rightPlain} of ${n} right from the text alone, ${study.rightHeaded} of ${n} with the path in front`, LEFT, 412, COLOR.green],
    [`practice: join the lines of a paragraph into one chunk: ${practice.lines} lines make ${counted(practice.chunks.length, 'chunk')}, where a chunk for each line makes ${practice.perLine}`, LEFT, 436, COLOR.amber],
    ['a pick that is not the chunk that answers', LEFT + 30, 463, COLOR.dim], ['two chunks that differ in one word once the headings are gone', 408, 463, COLOR.dim],
  ];
};
const sorted = (rows) => rows.map((row) => JSON.stringify(row.map((value) => (typeof value === 'number' ? micro(value) : value)))).sort();

test('each further input finishes on its page, its list, its chunks, its scores and its lines, every text in its place, on the canvas and apart', () => {
  for (const replay of further()) {
    const { data: input, timeline: laid } = replay;
    const { lines, chunks, asked } = studyOf(input);
    const end = replay.scene(laid.duration);
    assert.equal(end.finished, true);
    assert.ok(end.lines.every((line) => line.shown === 1 && line.read === 1 && !line.current));
    assert.deepEqual(end.chunks.map((chunk) => [chunk.path, chunk.textAlpha, chunk.pathAlpha, chunk.fly, chunk.copy]), chunks.map((chunk) => [chunk.path, 1, 1, 1, 1]));
    const last = lines.findLast((line) => line.level);
    assert.deepEqual([end.path, end.op.closed, end.op.opened, end.op.line], [lines.at(-1).path, last.closed, last.opened, last.text]);
    assert.deepEqual([end.question.alpha, end.question.plainAlpha, end.question.headedAlpha, end.tally.alpha, end.practice], [1, 1, 1, 1, 1]);
    const picture = drawnFor(replay, laid.duration);
    assert.deepEqual(sorted(picture.texts.map((item) => [item.text, item.x, item.y, item.color])), sorted(finishedTextsFor(input)), `${replay.label}: the texts of the finished picture`);
    assert.ok(picture.texts.every((item) => item.alpha === 1));
    // The background, the boxes of the twins, the box of each column on its pick, and the key's two.
    assert.deepEqual(picture.rects.map((item) => [item.x, item.y, item.w, item.h]), [[0, 0, W, H]], `${replay.label}: no bar once the page is read`);
    const strokes = [
      ...[asked.plainPick, asked.wanted].map((number) => [CHUNK_X - 5.5, CHUNK_Y + number * CHUNK_STEP + 3.5, 338, 17, COLOR.amber]),
      [ALONE_X - 12.5, CHUNK_Y + asked.plainPick * CHUNK_STEP - 2.5, 25, 19, asked.plainPick === asked.wanted ? COLOR.amber : COLOR.red],
      [PATH_X - 12.5, CHUNK_Y + asked.headedPick * CHUNK_STEP - 2.5, 25, 19, COLOR.green],
      [LEFT + 0.5, 452.5, 21, 12, COLOR.red], [378.5, 452.5, 21, 12, COLOR.amber],
    ];
    assert.deepEqual(sorted(picture.strokes.map((item) => [item.x, item.y, item.w, item.h, item.color])), sorted(strokes), `${replay.label}: the boxes of the finished picture`);
    // At every moment each text is on the canvas, and at the end of each step, when nothing is moving, the texts stand apart.
    for (let t = 0; t <= laid.duration; t += 0.1) {
      for (const box of visible(drawnFor(replay, t)).map(boxOf)) assert.ok(onCanvas(box), `${replay.label} at ${t}: ${box.text} on the canvas`);
    }
    for (const beat of laid.beats) {
      const still = visible(drawnFor(replay, beat.start + beat.duration - 0.01)).map(boxOf);
      still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(apart(one, other), `${replay.label}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    }
  }
});

// Pages at the edges of the limits, as the Python suite's limit_cases() builds them.
// Second headings as long as the lines of what each heading did allow: the twins are chunks 0 and 2, under Delivery,
// and the heading of level 1 after chunk 3 takes out a, B and w.
const longTitles = (a, b, B = 'B', w = 'W', z = 'Z') => ({
  page: [`# ${a}`, `## ${b}`, '### Delivery', 'Delivery takes 2 days.', '### Fees', 'Fees are shown at checkout.', `## ${B}`,
    '### Delivery', 'Delivery takes 5 days.', `### ${w}`, 'Returns are free.', `# ${z}`, 'Sign in with a code.'].join('\n') + '\n',
  questions: [[`How long does delivery take for ${B}?`, 2], ['How much are the fees?', 1], ['Can I get help?', 0]],
  longPage: '# Delivery\nDelivery takes 2 days.\nIt can take longer.\n',
});
// The page whose caption of the question is the longest the limits allow: a first question of 75 characters, the
// second heading of the wrong twin opened while the first stretch only appends, and that of the right twin taken out
// by the heading of level 1 after it, each line of what they did ending at 870.3 px.
const widestPage = (question, A = 'Orders Placed Through Stores', B = 'B C D E F G H J K L M N') => ({
  page: ['# S', `## ${A}`, '### Pickup', 'Pickup opens at 9.', '### X', 'Fees are shown at checkout.', '# S', 'Prices include sales tax.',
    `## ${B}`, '### Pickup', 'Pickup opens at 11.', '# Q', 'Sign up with an email.'].join('\n') + '\n',
  questions: [[question, 3], ['Where are the fees shown?', 1], ['When does pickup open in the first store?', 0]],
  longPage: '# Pickup\nPickup opens at 9.\nBring your code.\n',
});
const WIDEST_QUESTION = 'When does pickup open for B C D E F G H J K L M N, and who can help me now?';
const LIMIT_CASES = (() => {
  const own = data;
  const [shop, grocer] = alternateInputs;
  const but = (base, changes) => ({ ...structuredClone(base), ...structuredClone(changes) });
  const without = (base, name) => Object.fromEntries(Object.entries(structuredClone(base)).filter(([key]) => key !== name));
  const paged = (base, lines) => but(base, { page: lines.join('\n') + '\n' });
  const edit = (base, index, text) => { const lines = pageLines(base.page); lines[index] = text; return paged(base, lines); };
  const insert = (base, index, text) => { const lines = pageLines(base.page); lines.splice(index, 0, text); return paged(base, lines); };
  const drop = (base, ...indexes) => paged(base, pageLines(base.page).filter((line, index) => !indexes.includes(index)));
  const asked = (base, index, question) => { const copy = structuredClone(base); copy.questions[index] = question; return copy; };
  const renamed = (base, old, name) => paged(base, pageLines(base.page).map((line) => (line.startsWith('#') && line.slice(line.indexOf(' ') + 1) === old ? `${line.slice(0, line.indexOf(' ') + 1)}${name}` : line)));
  const practiceOf = (lines) => '# Billing\nRefunds reach your card.\nWeekends do not count.\n' + '\n'.repeat(lines - 3);
  const q = own.questions;
  const shopWithout8 = pageLines(shop.page).filter((line, index) => index !== 8);
  return [
    // Drawn: the lesson's page, the two further pages, and pages at an edge.
    ["the lesson's page", own],
    ['the shop', shop],
    ['the grocer', grocer],
    ['a chunk number written as 2.0', asked(own, 0, [q[0][0], 2.0])],
    ['a title with a digit', renamed(own, 'Password', 'Password 2')],
    ['a line of fifty characters', edit(own, 13, 'Reset your password from the sign-in page on time.')],
    ['a line of what a heading did that ends at its margin', renamed(own, 'Password', 'Password and Sign In Options')],
    ['a chunk path that ends at its margin', longTitles('Customer Service', 'Orders Placed Through Stores')],
    ['a third stretch of five lines', insert(shop, 8, '### Care')],
    ['sixteen questions', but(own, { questions: [...q, ...q, ...q, q[4]] })],
    ['a practice page that joins into one chunk', but(own, { longPage: '# Billing\nRefunds reach your card.\nWeekends do not count.\n' })],
    ['a practice page of 999999 lines', but(own, { longPage: practiceOf(999999) })],
    ['the widest caption', widestPage(WIDEST_QUESTION)],
    // Refused: the input.
    ['an input without its practice page', without(own, 'longPage')],
    ['an input with a key more', but(own, { seed: 3 })],
    ['an input with a key renamed', { text: own.page, questions: structuredClone(q), longPage: own.longPage }],
    ['a list for the input', [structuredClone(own)]],
    ['no input at all', null],
    ['the page as a number', but(own, { page: 7 })],
    ['the page as a list of lines', but(own, { page: pageLines(own.page) })],
    ['a tab in a line', edit(own, 3, 'Refunds reach your card\twithin 10 working days.')],
    ['a letter with an accent', edit(own, 6, '## Europ\u00e9')],
    ['a page with a carriage return', but(own, { page: own.page.replaceAll('\n', '\r\n') })],
    ['an empty line', insert(drop(own, 13), 4, '')],
    ['a line of spaces', insert(drop(own, 13), 4, '   ')],
    ['a line with a space at its end', edit(own, 3, 'Refunds reach your card within 10 working days. ')],
    ['a line with a space at its start', edit(own, 3, ' Refunds reach your card within 10 working days.')],
    ['a heading without its space', edit(own, 0, '#Billing')],
    ['a heading without a title', edit(own, 11, '#')],
    ['a heading of two spaces', edit(own, 0, '#  Billing')],
    ['a title with a hyphen', edit(own, 12, '## Pass-word')],
    ['a title with a colon', edit(own, 12, '## Password:')],
    ['a title of two spaces between words', edit(own, 1, '## United  States')],
    ['a heading that skips a level', drop(own, 1)],
    ['a line of fifty-one characters', edit(own, 13, 'Reset your password from the sign-in page, on time.')],
    ['fifteen lines', insert(own, 13, '### Reset')],
    ['the questions as text', but(own, { questions: 'How long do refunds take in Europe?' })],
    ['no questions', but(own, { questions: [] })],
    ['a chunk number as text', asked(own, 1, ['When are invoices issued in Europe?', '3'])],
    ['a chunk number below 0', asked(own, 1, ['When are invoices issued in Europe?', -1])],
    ['a chunk number of 2.5', asked(own, 1, ['When are invoices issued in Europe?', 2.5])],
    ['a chunk number that is true', asked(own, 1, ['When are invoices issued in Europe?', true])],
    ['a question without its chunk', asked(own, 1, ['When are invoices issued in Europe?'])],
    ['a question of three parts', asked(own, 1, ['When are invoices issued in Europe?', 3, 3])],
    ['a question that is a number', asked(own, 1, [7, 3])],
    ['an empty question', asked(own, 1, ['', 3])],
    ['a question with a space at its start', asked(own, 1, [' When are invoices issued in Europe?', 3])],
    ['a question with a letter with an accent', asked(own, 1, ['When are invoices issued in Europ\u00e9?', 3])],
    ['no practice page', but(own, { longPage: null })],
    ['a practice page with a letter with an accent', but(own, { longPage: '# Billing\nRefunds reach your card.\nCaf\u00e9 cards do not count.\n' })],
    ['a practice page of a million lines', but(own, { longPage: practiceOf(1000000) })],
    // Refused: the reading of the page.
    ['four paragraphs', drop(own, 13)],
    ['six paragraphs', insert(shop, 8, 'Bags fit in the overhead bin.')],
    ['a question that wants chunk 5', asked(own, 4, ['How do I reset my password?', 5])],
    ['a heading after the last paragraph', paged(shop, [...pageLines(shop.page), '## More'])],
    ['a page that opens with a paragraph', paged(shop, ['Welcome to the shop.', ...pageLines(shop.page).filter((line, index) => index !== 7)])],
    ['a first stretch that closes a heading', insert(shop, 1, '## Kids')],
    ['two headings between the first two paragraphs', insert(shop, 5, '#### Fit')],
    ['a heading after the first paragraph that closes nothing', edit(own, 4, '#### Invoices')],
    ['the third paragraph right after the second', drop(own, 6, 7)],
    ['a third heading that closes one', edit(own, 6, '### Europe')],
    ['a heading at the level of the third between its paragraphs', edit(own, 9, '## Invoices')],
    ['a heading of level 2 after the fourth paragraph', edit(own, 11, '## Access')],
    ['the last paragraph right after the fourth', drop(own, 11, 12)],
    ['a third stretch of six lines', insert(insert(drop(shop, 11), 8, '### Care'), 7, '### Dust')],
    ['a last stretch of four lines', insert(shop, 12, '### Change')],
    ['a first question that shares two words with the twins', asked(own, 0, ['How long do refunds take to reach Europe?', 2])],
    ['a first question that three chunks share a word with', asked(own, 0, ['How long do refunds take in Europe, says this page?', 2])],
    ['a first question answered by the first twin', asked(own, 0, ['How long do refunds take in United States?', 0])],
    ['twins that differ in two words', edit(own, 8, 'Refunds reach your card within 5 business days.')],
    ['twins under the same path', edit(own, 6, '## United States')],
    ['twins two levels deep', paged(own, ['# Billing', '## United States', 'Refunds reach your card within 10 working days.', '## Canada',
      'Invoices are issued on day 1 of each month.', '# Billing', '## Europe', 'Refunds reach your card within 5 working days.',
      'Invoices are issued on day 28 of each month.', '# Access', 'Reset your password from the sign-in page.'])],
    ['twins under last headings that differ', edit(own, 7, '### Returns')],
    ['twins under paths of different lengths', insert(shop, 9, '#### Care')],
    ['twins under a heading the captions do not know', renamed(own, 'Refunds', 'Refund Rules')],
    ['twins under a heading named constructor', renamed(own, 'Refunds', 'constructor')],
    ['a third chunk about returns', paged(shop, [...shopWithout8.slice(0, 7), '### Returns', ...shopWithout8.slice(7)])],
    ['a first question that the path does not decide', asked(own, 0, ['How long do refunds take?', 2])],
    ['a first question that the path gives to another chunk', asked(own, 0, ['How long do refunds take for United States cards in Europe?', 2])],
    ['a first question that a later chunk ties with the path', asked(renamed(shop, 'Email', 'Login'), 0, ['How long do returns of bags take, account login?', 3])],
    ['a question that the path gets wrong', asked(own, 1, ['When are invoices issued in Europe?', 1])],
    ['no question won by a tie', but(own, { questions: [q[0], q[1], q[4]] })],
    ['a practice page that joins nothing', but(own, { longPage: '# Billing\nRefunds reach your card.\n' })],
    ['a list past its margin', longTitles('Customer Service and Support', 'Orders Placed Through Store')],
    ['a line of what a heading did a character past its margin', renamed(own, 'Password', 'Passwords and Sign In Options')],
    ['a chunk path a character past its margin', longTitles('Customer Services', 'Orders Placed Through Stores')],
    ['a second heading of the wrong twin a character longer', widestPage(WIDEST_QUESTION, 'Orders Placed Through a Store')],
    ['a second heading of the right twin a character longer', widestPage(WIDEST_QUESTION, undefined, 'BB C D E F G H J K L M N')],
    ['a first question a character longer', widestPage(`${WIDEST_QUESTION}!`)],
    ['seventeen questions', but(own, { questions: [...q, ...q, ...q, q[3], q[4]] })],
    ['several limits at once', edit(edit(own, 3, 'Refunds reach your card within 10 working days. '), 12, '## Pass-word')],
  ];
})();

// What the model says of each page at an edge it refuses, word for word; the pages at an edge it draws are not here.
const REFUSALS = {
  "an input without its practice page":
    "the input is an object of exactly page, questions and longPage",
  "an input with a key more":
    "the input is an object of exactly page, questions and longPage",
  "an input with a key renamed":
    "the input is an object of exactly page, questions and longPage",
  "a list for the input":
    "the input is an object of exactly page, questions and longPage",
  "no input at all":
    "the input is an object of exactly page, questions and longPage",
  "the page as a number":
    "the page is 7: a page is text, one line for each heading or paragraph",
  "the page as a list of lines":
    "the page is [\"# Billing\",\"## United States\",\"### Refunds\",\"Refunds reach your card within 10 working days.\",\"### Invoices\",\"Invoices are issued on day 1 of each month.\",\"## Europe\",\"### Refunds\",\"Refunds reach your card within 5 working days.\",\"### Invoices\",\"Invoices are issued on day 28 of each month.\",\"# Access\",\"## Password\",\"Reset your password from the sign-in page.\"]: a page is text, one line for each heading or paragraph",
  "a tab in a line":
    "line 4 is \"Refunds reach your card\\twithin 10 working days.\": a page of printable characters is cut into lines and words alike by JavaScript and by Python",
  "a letter with an accent":
    "line 7 is \"## Europé\": a page of printable characters is cut into lines and words alike by JavaScript and by Python",
  "a page with a carriage return":
    "line 1 is \"# Billing\\r\": a page of printable characters is cut into lines and words alike by JavaScript and by Python",
  "an empty line":
    "line 5 is empty: the page counts every line as a heading or a paragraph, and the bar reads each one",
  "a line of spaces":
    "line 5 is empty: the page counts every line as a heading or a paragraph, and the bar reads each one",
  "a line with a space at its end":
    "line 4 is \"Refunds reach your card within 10 working days. \": a line has no space at either end, as its chunk is the line itself, which travels from where it is drawn",
  "a line with a space at its start":
    "line 4 is \" Refunds reach your card within 10 working days.\": a line has no space at either end, as its chunk is the line itself, which travels from where it is drawn",
  "a heading without its space":
    "line 1 is \"#Billing\": a heading is one # for each level, a space, and a title of letters and digits in words one space apart, which the list shows in quotes",
  "a heading without a title":
    "line 12 is \"#\": a heading is one # for each level, a space, and a title of letters and digits in words one space apart, which the list shows in quotes",
  "a heading of two spaces":
    "line 1 is \"#  Billing\": a heading is one # for each level, a space, and a title of letters and digits in words one space apart, which the list shows in quotes",
  "a title with a hyphen":
    "line 13 is \"## Pass-word\": a heading is one # for each level, a space, and a title of letters and digits in words one space apart, which the list shows in quotes",
  "a title with a colon":
    "line 13 is \"## Password:\": a heading is one # for each level, a space, and a title of letters and digits in words one space apart, which the list shows in quotes",
  "a title of two spaces between words":
    "line 2 is \"## United  States\": a heading is one # for each level, a space, and a title of letters and digits in words one space apart, which the list shows in quotes",
  "a heading that skips a level":
    "the heading \"### Refunds\" has level 3 under 1 open heading: a heading that skips a level sits under the last open one, and the captions take its level for its place in the list",
  "a line of fifty-one characters":
    "line 14 is 51 characters, which end at 361.3 px, past the chunk numbers at 360",
  "fifteen lines":
    "15 lines: the last would stand at 314 px, 18 px above the question, where the page keeps two lines between them",
  "the questions as text":
    "the questions are \"How long do refunds take in Europe?\": a list of one or more pairs, each a question and the number of the chunk that answers it",
  "no questions":
    "the questions are []: a list of one or more pairs, each a question and the number of the chunk that answers it",
  "a chunk number as text":
    "the questions are [[\"How long do refunds take in Europe?\",2],[\"When are invoices issued in Europe?\",\"3\"],[\"How long do refunds take in the United States?\",0],[\"When are invoices issued in the United States?\",1],[\"How do I reset my password?\",4]]: a list of one or more pairs, each a question and the number of the chunk that answers it",
  "a chunk number below 0":
    "the questions are [[\"How long do refunds take in Europe?\",2],[\"When are invoices issued in Europe?\",-1],[\"How long do refunds take in the United States?\",0],[\"When are invoices issued in the United States?\",1],[\"How do I reset my password?\",4]]: a list of one or more pairs, each a question and the number of the chunk that answers it",
  "a chunk number of 2.5":
    "the questions are [[\"How long do refunds take in Europe?\",2],[\"When are invoices issued in Europe?\",2.5],[\"How long do refunds take in the United States?\",0],[\"When are invoices issued in the United States?\",1],[\"How do I reset my password?\",4]]: a list of one or more pairs, each a question and the number of the chunk that answers it",
  "a chunk number that is true":
    "the questions are [[\"How long do refunds take in Europe?\",2],[\"When are invoices issued in Europe?\",true],[\"How long do refunds take in the United States?\",0],[\"When are invoices issued in the United States?\",1],[\"How do I reset my password?\",4]]: a list of one or more pairs, each a question and the number of the chunk that answers it",
  "a question without its chunk":
    "the questions are [[\"How long do refunds take in Europe?\",2],[\"When are invoices issued in Europe?\"],[\"How long do refunds take in the United States?\",0],[\"When are invoices issued in the United States?\",1],[\"How do I reset my password?\",4]]: a list of one or more pairs, each a question and the number of the chunk that answers it",
  "a question of three parts":
    "the questions are [[\"How long do refunds take in Europe?\",2],[\"When are invoices issued in Europe?\",3,3],[\"How long do refunds take in the United States?\",0],[\"When are invoices issued in the United States?\",1],[\"How do I reset my password?\",4]]: a list of one or more pairs, each a question and the number of the chunk that answers it",
  "a question that is a number":
    "the questions are [[\"How long do refunds take in Europe?\",2],[7,3],[\"How long do refunds take in the United States?\",0],[\"When are invoices issued in the United States?\",1],[\"How do I reset my password?\",4]]: a list of one or more pairs, each a question and the number of the chunk that answers it",
  "an empty question":
    "question 2 is \"\": a question is printable characters with no space at either end",
  "a question with a space at its start":
    "question 2 is \" When are invoices issued in Europe?\": a question is printable characters with no space at either end",
  "a question with a letter with an accent":
    "question 2 is \"When are invoices issued in Europé?\": a question is printable characters with no space at either end",
  "no practice page":
    "the practice page is null: the practice page is text",
  "a practice page with a letter with an accent":
    "line 3 of the practice page is \"Café cards do not count.\": it is printable characters, as the page is",
  "a practice page of a million lines":
    "the practice page is 1000000 lines: the practice line is drawn for a page of 999999 lines at most, whose three counts end it by 840.7 px",
  "four paragraphs":
    "4 paragraphs: the four stretches of reading end at paragraphs 1, 2, 4 and 5, so the page has five",
  "six paragraphs":
    "6 paragraphs: the four stretches of reading end at paragraphs 1, 2, 4 and 5, so the page has five",
  "a question that wants chunk 5":
    "question 5 wants chunk 5: the page has five chunks, numbered 0 to 4",
  "a heading after the last paragraph":
    "the page goes on for 1 line after its last paragraph: the reading ends at the last paragraph",
  "a page that opens with a paragraph":
    "the page opens with a paragraph: the first stretch appends headings until the first paragraph gets a copy of the list",
  "a first stretch that closes a heading":
    "the heading Shoes closes Kids before the first paragraph: the first stretch only appends",
  "two headings between the first two paragraphs":
    "2 lines between the first two paragraphs: the second stretch is one heading and the paragraph that gets its copy",
  "a heading after the first paragraph that closes nothing":
    "the heading Invoices after the first paragraph closes nothing: the caption says it first deletes what is open at its level or deeper",
  "the third paragraph right after the second":
    "the third paragraph follows the second: the third stretch opens with a heading",
  "a third heading that closes one":
    "the heading Europe closes 1 heading: the caption says it closes two or more at once",
  "a heading at the level of the third between its paragraphs":
    "the heading Invoices at level 2 closes Europe before the fourth paragraph: the caption says the paragraphs under Europe get paths that start Billing, Europe",
  "a heading of level 2 after the fourth paragraph":
    "the heading Access after the fourth paragraph has level 2: the caption says it closes everything that was open, as a heading of level 1 does",
  "the last paragraph right after the fourth":
    "the fifth paragraph follows the fourth: the last stretch opens with a heading",
  "a third stretch of six lines":
    "the third stretch is 6 lines: in its step of 4.8 s the bar would come to a line 0.63 s after the one before, sooner than the 0.7 s a heading's title takes to reach the list",
  "a last stretch of four lines":
    "the last stretch is 4 lines: in its step of 3.6 s the bar would come to a line 0.65 s after the one before, sooner than the 0.7 s a heading's title takes to reach the list",
  "a first question that shares two words with the twins":
    "the first question shares at most 2 words with the text of a chunk, chunks 0 and 2 share that many, and chunk 2 answers it: the captions say the text alone shares 1 word with two chunks, and the first of them wins though it is not the one that answers",
  "a first question that three chunks share a word with":
    "the first question shares at most 1 word with the text of a chunk, chunks 0 and 2 and 4 share that many, and chunk 2 answers it: the captions say the text alone shares 1 word with two chunks, and the first of them wins though it is not the one that answers",
  "a first question answered by the first twin":
    "the first question shares at most 1 word with the text of a chunk, chunks 0 and 2 share that many, and chunk 0 answers it: the captions say the text alone shares 1 word with two chunks, and the first of them wins though it is not the one that answers",
  "twins that differ in two words":
    "the texts of chunks 0 and 2 differ in 2 and 2 words: the caption says the two differ in one word",
  "twins under the same path":
    "the paths of chunks 0 and 2 are Billing > United States > Refunds and Billing > United States > Refunds: the captions tell the two apart by the second heading of each path alone, under a last heading they share",
  "twins two levels deep":
    "the paths of chunks 0 and 2 are Billing > United States and Billing > Europe: the captions tell the two apart by the second heading of each path alone, under a last heading they share",
  "twins under last headings that differ":
    "the paths of chunks 0 and 2 are Billing > United States > Refunds and Billing > Europe > Returns: the captions tell the two apart by the second heading of each path alone, under a last heading they share",
  "twins under paths of different lengths":
    "the paths of chunks 0 and 3 are Orders > Shoes > Returns and Orders > Bags > Returns > Care: the captions tell the two apart by the second heading of each path alone, under a last heading they share",
  "twins under a heading the captions do not know":
    "the two chunks are under Refund Rules: the caption calls them the chunks about a heading it knows in the singular: Refunds, Returns, Invoices, Payments, Fees, Trials, Repairs, Delivery, Pickup, Shipping",
  "twins under a heading named constructor":
    "the two chunks are under constructor: the caption calls them the chunks about a heading it knows in the singular: Refunds, Returns, Invoices, Payments, Fees, Trials, Repairs, Delivery, Pickup, Shipping",
  "a third chunk about returns":
    "3 chunks have Returns in their paths: the captions speak of the two chunks about returns, the two that differ in one word",
  "a first question that the path does not decide":
    "with its path the first question gets chunk 0, which shares 1 word, and chunk 2 shares 1: the captions say the chunk that answers shares two words or more, more than any other",
  "a first question that the path gives to another chunk":
    "with its path the first question gets chunk 0, which shares 3 words, and chunk 2 shares 2: the captions say the chunk that answers shares two words or more, more than any other",
  "a first question that a later chunk ties with the path":
    "with its path the first question gets chunk 3, which shares 2 words, and chunk 3 shares 2: the captions say the chunk that answers shares two words or more, more than any other",
  "a question that the path gets wrong":
    "with the path question 2 gets chunk 3, and chunk 1 answers it: the caption says all of them are right with the path in front",
  "no question won by a tie":
    "no question that the text alone gets right is won by a tie: the caption counts those that only the order of the page decided, one or more",
  "a practice page that joins nothing":
    "the practice page gives 1 chunk for its 1 line of text: the caption says joining the lines of a paragraph gives fewer chunks than one for each line",
  "a list past its margin":
    "the list path = [\"Customer Service and Support\", \"Orders Placed Through Store\", \"Delivery\"] is 82 characters, which end at 876.6 px, past 872",
  "a line of what a heading did a character past its margin":
    "the line of what the heading Passwords and Sign In Options did is 82 characters, which end at 876.6 px, past 872",
  "a chunk path a character past its margin":
    "the path of chunk 0 is 60 characters, which end at 762.0 px, under the box of the scores at 757.5",
  "a second heading of the wrong twin a character longer":
    "the line of what the heading Orders Placed Through a Store did is 82 characters, which end at 876.6 px, past 872",
  "a second heading of the right twin a character longer":
    "the line of what the heading Q did is 82 characters, which end at 876.6 px, past 872",
  "a first question a character longer":
    "the line of the first question is 134 characters, which end at 872.2 px, past 872",
  "seventeen questions":
    "the line of the picks is 134 characters, which end at 872.2 px, past 872",
  "several limits at once":
    "line 4 is \"Refunds reach your card within 10 working days. \": a line has no space at either end, as its chunk is the line itself, which travels from where it is drawn",
};

test('the further inputs are drawn only within the limits: each page at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [91, 91]);
  const refused = {};
  const drawn = [];
  for (const [name, input] of LIMIT_CASES) {
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      continue;
    }
    drawn.push(name);
    // A page drawn at an edge says what it holds, no faster than the widest caption, finishes on the texts that its
    // page gives, and keeps every text on the canvas, and apart at the end of each step.
    const laid = buildTimeline(built);
    assert.deepEqual(laid.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the page holds`);
    for (const beat of laid.beats) assert.ok(beat.caption.length / beat.duration <= 56.6 + 1e-9, `${name}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
    const at = (seconds) => frame(W, H, (moment) => sceneAt(laid, built, input, moment), drawScene, seconds);
    const end = at(laid.duration);
    assert.deepEqual(sorted(end.texts.map((item) => [item.text, item.x, item.y, item.color])), sorted(finishedTextsFor(input)), `${name}: the texts of the finished picture`);
    for (const beat of laid.beats) {
      const still = at(beat.start + beat.duration - 0.01).texts.filter((item) => item.alpha > 0).map(boxOf);
      for (const box of still) assert.ok(onCanvas(box), `${name}, end of ${beat.kind}: ${box.text} on the canvas`);
      still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(apart(one, other), `${name}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    }
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 13, 'thirteen pages at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')), 'every limit but the pace of the captions refuses a page first');
});

test('the further inputs: the fastest caption the limits allow is the question of the widest page, 283 characters in five seconds, and a character more in either second heading or in the question is refused at its own limit', () => {
  const page = widestPage(WIDEST_QUESTION);
  const built = buildTrace(page);
  const laid = buildTimeline(built);
  const question = laid.beats.find((beat) => beat.kind === 'question');
  assert.deepEqual([question.caption.length, question.duration, WIDEST_QUESTION.length], [283, 5, 75]);
  assert.equal(Math.max(...laid.beats.map((beat) => beat.caption.length / beat.duration)), 283 / 5, 'the question is its fastest caption, at 56.6 characters a second');
  assert.deepEqual(laid.beats.map((beat) => beat.caption), captionsFor(page));
  // Its lines at their margins: the question's 133 characters end at 865.9 px, and the lines of what the two second
  // headings and the heading of level 1 after each twin did, 81 characters each, at 870.3 px.
  const study = studyOf(page);
  assert.equal(`question: ${WIDEST_QUESTION}   words shared with each chunk are on the right`.length, 133);
  assert.deepEqual(study.lines.flatMap((line, index) => (line.level && didOf(line).length === 81 ? [index] : [])), [1, 6, 11]);
  assert.ok(study.lines.every((line) => !line.level || didOf(line).length <= 81));
  assert.deepEqual([micro(LEFT + 133 * CHAR), micro(RIGHT + 81 * CHAR), micro(RIGHT + 82 * CHAR)], [865.9, 870.3, 876.6]);
  for (const [name, key] of [['a second heading of the wrong twin a character longer', 'did'], ['a second heading of the right twin a character longer', 'did'], ['a first question a character longer', 'question line']]) {
    assert.equal(keyOf(REFUSALS[name]), key, `${name}: refused at the ${key} limit`);
  }
  // No page at an edge that the limits draw is read faster.
  const fastest = LIMIT_CASES.filter(([name]) => !Object.hasOwn(REFUSALS, name)).map(([, input]) => {
    const each = buildTimeline(buildTrace(input));
    return Math.max(...each.beats.map((beat) => beat.caption.length / beat.duration));
  });
  assert.equal(Math.max(...fastest), 283 / 5);
});
