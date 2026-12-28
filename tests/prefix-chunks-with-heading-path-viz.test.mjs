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
