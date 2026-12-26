// The lesson animation must replay the real choice: its trace is compared
// with the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, counts, overlap, numbers, overlapWithNumbers, agreement, first, agreed, promptY, lineY,
  X_NAME, X_FIRST, X_AGREED, X_BAR, BAR_W, BAR_H, X_SCORE, X_TEXT, X_PANEL, DOT, BLOCK_TOP, BLOCK, LINE, W, H } from '../scenarios/keep-the-sample-the-others-agree-with/visuals/agreedSampleModel.js';

const at = (relative) => new URL(`../scenarios/keep-the-sample-the-others-agree-with/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('samples.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const SAMPLES = data.samples.map(([, samples]) => samples);
const PROMPTS = data.samples.map(([prompt]) => prompt);
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', VIOLET = '#b78cff';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const SCORES = [[0, 0.428571, 0.428571], [0.694444, 0.675214, 0.480769], [0.357143, 0.357143, 0], [0, 0.4, 0.4]];
const MARKED = [[true, false, false], [false, false, false], [false, false, true], [true, false, false]];
const AGREED = [1, 0, 0, 1];
// The words of a text another way: sign by sign, into a sorted list without repeats.
function wordsAnotherWay(text) {
  const out = [];
  let word = '';
  for (const sign of `${text} `) {
    if (sign.trim() === '') {
      let cut = word.toLowerCase();
      while (cut && '.,?!'.includes(cut[0])) cut = cut.slice(1);
      while (cut && '.,?!'.includes(cut[cut.length - 1])) cut = cut.slice(0, -1);
      if (cut && !out.includes(cut)) out.push(cut);
      word = '';
    } else word += sign;
  }
  return out.sort();
}
// The overlap another way, as an exact fraction [the words in common, all words], and the practice rule on top of it.
function fractionOf(one, other, numbersMustMatch = false) {
  const mine = wordsAnotherWay(one);
  const theirs = wordsAnotherWay(other);
  const digits = (list) => list.filter((word) => /^[0-9]+$/.test(word)).join(' ');
  const both = mine.filter((word) => theirs.includes(word)).length;
  const either = mine.length + theirs.length - both;
  return numbersMustMatch && digits(mine) !== digits(theirs) ? [0, 1] : [both, either || 1];
}
// The places of the samples with the highest agreement, counted with whole numbers only.
function bestPlaces(samples, numbersMustMatch = false) {
  const totals = samples.map((sample, place) => samples.reduce(([top, bottom], other, there) => {
    if (there === place) return [top, bottom];
    const [both, either] = fractionOf(sample, other, numbersMustMatch);
    return [top * either + both * bottom, bottom * either];
  }, [0, 1]));
  const higher = (one, other) => one[0] * other[1] > other[0] * one[1];
  return totals.map((total, place) => place).filter((place) => !totals.some((other) => higher(other, totals[place])));
}
// Seeded samples: three to five short texts of a few words, some with a number, some of them the same.
function samplesOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const pool = ['refund', 'takes', 'business', 'days', 'plan', 'change', 'the', 'a', 'your', 'link', '5', '30', '12', 'Days.', 'Plan,'];
  return Array.from({ length: count }, () => Array.from({ length: 3 + next(3) }, () => Array.from({ length: 2 + next(5) }, () => pool[next(pool.length)]).join(' ')));
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The parts of the picture. A line of a sample is found by its height: [the prompt, the place].
const lineOf = (y) => { for (let block = 0; block < 4; block += 1) for (let place = 0; place < 3; place += 1) if (near(lineY(block, place), y)) return [block, place]; return null; };
const textsOf = (picture) => picture.written.filter((entry) => entry.x === X_TEXT && lineOf(entry.y)).map((entry) => [...lineOf(entry.y), entry.text, entry.color]);
const tracksOf = (picture) => picture.rects.filter((rect) => rect.x === X_BAR && rect.h === BAR_H && rect.color === BAND && rect.w === BAR_W).map((rect) => lineOf(rect.y + 7));
const fillsOf = (picture) => picture.rects.filter((rect) => rect.x === X_BAR && rect.h === BAR_H && rect.color === INK).map((rect) => [...lineOf(rect.y + 7), rect.w]);
const scoresOf = (picture) => picture.written.filter((entry) => entry.x === X_SCORE && lineOf(entry.y)).map((entry) => [...lineOf(entry.y), entry.text]);
const squaresOf = (picture, x, color) => picture.rects.filter((rect) => rect.x === x && rect.w === DOT && rect.h === DOT && rect.color === color && lineOf(rect.y + DOT)).map((rect) => lineOf(rect.y + DOT));
const panelOf = (picture) => picture.written.filter((entry) => entry.x === X_PANEL).map((entry) => [entry.y, entry.text, entry.color]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([[...words('A refund takes 5 business days.')].sort(), [...words('Yes, you CAN. Can you?')].sort(), [...words(' . , ?! ')], [...words('...and then?!')].sort(), numbers('Open from 9 to 17 on weekdays.'), numbers('It costs 3.5 units, 12 of them, at 5pm.')],
    [['5', 'a', 'business', 'days', 'refund', 'takes'], ['can', 'yes', 'you'], [], ['and', 'then'], ['17', '9'], ['12']]);
  assert.deepEqual([overlap(SAMPLES[0][1], SAMPLES[0][2]), overlap(SAMPLES[0][0], SAMPLES[0][1]), overlap('', ''), overlap('A b c.', 'c B a'), counts(SAMPLES[0][1], SAMPLES[0][2]), agreement(['one']), agreement([]), agreed(['one']), first(SAMPLES[0])],
    [6 / 7, 0, 0, 1, { both: 6, either: 7 }, [0], [], 'one', SAMPLES[0][0]]);
  assert.deepEqual([overlapWithNumbers('A refund takes 5 business days.', 'A refund takes 30 business days.'), overlapWithNumbers('It takes 5 to 7 days.', 'It takes 5 days.'), overlapWithNumbers('It takes 5 days.', 'It takes a few days.'), overlapWithNumbers('Open 9 to 17.', 'Open 17 to 9.'), near(overlapWithNumbers('Use the reset link.', 'Use the reset link on the page.'), 4 / 6)],
    [0, 0, 0, 1, true], 'for the practice answer two texts with different numbers do not agree at all');
  assert.deepEqual([SAMPLES.map((samples) => samples.indexOf(agreed(samples))), SAMPLES.map((samples) => agreement(samples).map((score) => Math.round(score * 1e6) / 1e6)), data.practice.samples.map(([, samples]) => samples.indexOf(agreed(samples, overlapWithNumbers))), data.practice.samples.map(([, samples]) => samples.indexOf(agreed(samples)))],
    [AGREED, SCORES, [1, 0, 0, 0], [0, 0, 0, 0]]);
  const lists = [...SAMPLES, ...data.practice.samples.map(([, samples]) => samples), ...samplesOf(7, 400)];
  for (const samples of lists) {
    for (const sample of samples) assert.deepEqual([...words(sample)].sort(), wordsAnotherWay(sample));
    const [both, either] = fractionOf(samples[0], samples[1]);
    assert.ok(near(overlap(samples[0], samples[1]), both / either) && overlap(samples[0], samples[1]) === overlap(samples[1], samples[0]));
    assert.equal(samples.indexOf(agreed(samples)), bestPlaces(samples)[0], 'the earliest of the samples whose agreement is exactly the highest');
    assert.equal(samples.indexOf(agreed(samples, overlapWithNumbers)), bestPlaces(samples, true)[0]);
    for (const order of [[...samples].reverse(), [...samples.slice(1), samples[0]]]) assert.equal(order.indexOf(agreed(order)), bestPlaces(order)[0]);
  }
  assert.deepEqual([PROMPTS, SAMPLES.map((samples) => samples.length), data.off.length, data.practice.off], [['How long does a refund take?', 'Can I change my plan?', 'Where is my invoice?', 'How do I reset my password?'], [3, 3, 3, 3], 3, ['A refund takes 30 business days to arrive.', 'The team plan has 25 seats.']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['samples', 'first', 'overlap', 'agreement', 'agreed', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['4 prompts, and 3 samples of the teacher for each. A person who read them marked 3 of the 12 samples as off', 'As shipped, the first sample of each prompt is kept as the target. For 2 of the 4 prompts that is a sample that was marked as off',
    'The first sample of the first prompt shares no word with the other two, and those two share 6 of 7 words', 'A sample that went off agrees with nobody here: 0.00',
    'The sample with the highest agreement is kept, and of equal ones the earliest. Of the 4 kept samples, 0 were marked as off', '2 of 4 kept samples were marked as off as shipped, and 0 of 4 by agreement',
    'When texts with different numbers do not agree, 0 of 4 kept samples were marked as off, and not 1']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['4 prompts, 3 teacher samples each', '  0.00  shipped  Please contact your bank about this charge.', '  0.43  agreed   A refund takes 5 business days.', '  0.69  both     You can change your plan in the settings.',
    '  0.00           I am sorry but I cannot help with that.', 'as shipped, the first sample: 2 of 4 kept samples were marked as off', 'by agreement: 0 of 4 kept samples were marked as off']) assert.ok(output.includes(printed), printed);
  for (const printed of ['samples with different numbers do not agree', '  0.00          A refund takes 30 business days to arrive.', '  0.10  agreed  A refund takes 5 business days.', 'by agreement: 0 of 4 kept samples were marked as off']) assert.ok(practiceOutput.includes(printed), printed);
  // What the captions say about the first prompt holds for the samples.
  assert.deepEqual([trace.rows[0].pairs.filter((pair) => pair.one === 0 || pair.other === 0).map((pair) => pair.both), trace.rows.flatMap((row) => row.samples.filter((sample) => sample.off).map((sample) => sample.agreement))], [[0, 0], [0, 0, 0]]);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every sample has a line with its text, violet where a person marked it as off, under the prompt that it answers', () => {
  const start = drawn(endOf('samples'));
  assert.deepEqual(textsOf(start), SAMPLES.flatMap((samples, block) => samples.map((text, place) => [block, place, text, MARKED[block][place] ? VIOLET : INK])));
  PROMPTS.forEach((prompt, block) => assert.ok(start.written.some((entry) => entry.text === prompt && entry.x === X_NAME && near(entry.y, promptY(block)) && entry.color === DIM), prompt));
  assert.deepEqual([tracksOf(start).length, fillsOf(start).length, scoresOf(start).length, squaresOf(start, X_FIRST, RED).length, squaresOf(start, X_AGREED, GREEN).length, panelOf(start).length], [12, 0, 0, 0, 0, 0], 'a track for each bar, and nothing on it yet');
  assert.deepEqual(textsOf(start).filter(([, , , color]) => color === VIOLET).map(([, , text]) => text).sort(), [...data.off].sort(), 'the violet lines are the samples that were marked');
  const longest = Math.max(...SAMPLES.flat().map((text) => text.length));
  assert.ok(lineY(0, 1) - lineY(0, 0) === LINE && promptY(1) - promptY(0) === BLOCK && promptY(0) === BLOCK_TOP + 10 && lineY(0, 0) - promptY(0) >= 14 && promptY(1) - lineY(0, 2) >= 14 && lineY(3, 2) < 350 && X_TEXT + longest * 6.93 < X_PANEL && X_PANEL + 36 * 6.3 < W - 20
    && X_FIRST + DOT < X_AGREED && X_AGREED + DOT < X_BAR && X_BAR + BAR_W < X_SCORE && X_SCORE + 4 * 6.3 < X_TEXT, 'the marks, the bar, the number, and the text stand side by side and the lines do not touch');
});

test('the bar and the number of a line are the agreement of its sample, and a sample that went off has no bar', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(fillsOf(end).map(([block, place, width]) => [block, place, Math.round(width / BAR_W * 1e6) / 1e6]), SCORES.flatMap((scores, block) => scores.map((score, place) => [block, place, score])));
  assert.deepEqual(scoresOf(end), SCORES.flatMap((scores, block) => scores.map((score, place) => [block, place, score.toFixed(2)])));
  assert.deepEqual(fillsOf(end).filter(([block, place]) => MARKED[block][place]).map(([, , width]) => width), [0, 0, 0]);
  // Halfway through their growth the bars are half as long.
  const moment = beatOf('agreement').start + 0.4 + 1.0;
  assert.ok(near(scene(moment).bars, 0.5));
  assert.deepEqual(fillsOf(drawn(moment)).map(([block, place, width]) => [block, place, Math.round(width / BAR_W * 2e6) / 1e6]), SCORES.flatMap((scores, block) => scores.map((score, place) => [block, place, score])));
  assert.ok(end.rects.filter((rect) => rect.x === X_BAR && rect.h === BAR_H).every((rect) => rect.w <= BAR_W && rect.w >= 0), 'no bar is longer than its track');
});

test('a red square marks the first sample and a green square the sample with the longest bar, the earliest of equal ones', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual([squaresOf(end, X_FIRST, RED), squaresOf(end, X_AGREED, GREEN)], [[[0, 0], [1, 0], [2, 0], [3, 0]], AGREED.map((place, block) => [block, place])]);
  const widths = fillsOf(end);
  squaresOf(end, X_AGREED, GREEN).forEach(([block, place]) => {
    const mine = widths.filter(([there]) => there === block).map(([, , width]) => width);
    assert.equal(place, mine.findIndex((width) => near(width, Math.max(...mine))), `the longest bar of prompt ${block}, and the first of equal ones`);
  });
  const colorAt = (block, place) => textsOf(end).find(([there, line]) => there === block && line === place)[3];
  assert.deepEqual([squaresOf(end, X_FIRST, RED).filter(([block, place]) => colorAt(block, place) === VIOLET).length, squaresOf(end, X_AGREED, GREEN).filter(([block, place]) => colorAt(block, place) === VIOLET).length, trace.shipped, trace.ruled], [2, 0, 2, 0],
    'the red squares on violet lines are the kept samples that the summary counts, and no green square is on a violet line');
});

test('the overlaps of the first prompt are written out, and the steps come in order', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(panelOf(end), [[promptY(0), 'the overlaps of the first prompt', DIM], [lineY(0, 0), 'samples 1 and 2: 0 of 13 words, 0.00', INK], [lineY(0, 1), 'samples 1 and 3: 0 of 14 words, 0.00', INK], [lineY(0, 2), 'samples 2 and 3: 6 of 7 words, 0.86', INK], [promptY(1), 'sample 2: (0.00 + 0.86) / 2 = 0.43', INK]]);
  assert.equal(scoresOf(end).find(([block, place]) => block === 0 && place === 1)[2], '0.43', 'the mean in the panel is the number on the line of that sample');
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.firstMarks > 0) assert.ok(near(now.lines, 12), where);
    if (now.pairs > 0) assert.ok(near(now.firstMarks, 4), where);
    if (now.bars > 0) assert.ok(near(now.pairs, 3), where);
    if (now.mean > 0) assert.equal(now.bars, 1, where);
    if (now.agreedMarks > 0) assert.equal(now.mean, 1, where);
    if (now.shippedLine > 0) assert.ok(near(now.agreedMarks, 4), where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const coming = drawn(beatOf('samples').start + 0.4 + 1.5);
  assert.deepEqual(textsOf(coming).map(([block, place]) => [block, place]), [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], 'the samples come in line by line, prompt by prompt');
  const shipped = drawn(endOf('first'));
  assert.deepEqual([squaresOf(shipped, X_FIRST, RED).length, squaresOf(shipped, X_AGREED, GREEN).length, fillsOf(shipped).length, panelOf(shipped).length], [4, 0, 0, 0]);
  const pairs = drawn(endOf('overlap'));
  assert.deepEqual([panelOf(pairs).length, fillsOf(pairs).length, scoresOf(pairs).length], [4, 0, 0], 'the three overlaps under their heading, and no bar yet');
  const bars = drawn(endOf('agreement'));
  assert.deepEqual([fillsOf(bars).length, panelOf(bars).length, squaresOf(bars, X_AGREED, GREEN).length, bars.written.filter((entry) => entry.y > 376 && entry.y < 430).length], [12, 5, 0, 0]);
  const kept = drawn(endOf('agreed'));
  assert.deepEqual([squaresOf(kept, X_AGREED, GREEN).length, kept.written.filter((entry) => entry.y > 376 && entry.y < 430).length], [4, 0]);
});

test('the final scene holds the twelve lines and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.lines, end.firstMarks, end.pairs, end.bars, end.mean, end.agreedMarks, end.shippedLine, end.ruleLine, end.practiceLine], [12, 4, 3, 1, 1, 4, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.lines, now.firstMarks, now.pairs, now.bars, now.mean, now.agreedMarks, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['four prompts, three samples of the teacher for each: which sample becomes the target', 'the bar of a sample is its agreement: the mean share of words that it has in common with the other two',
    'as shipped, the first sample: 2 of 4 kept samples were marked as off', 'by agreement: 0 of 4 kept samples were marked as off', 'practice: texts with different numbers do not agree: 0 of 4 kept samples were marked as off, and not 1',
    'kept as shipped, the first sample', 'kept by agreement', 'a sample that a person marked as off']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  const key = drawn(timeline.duration);
  assert.deepEqual([key.rects.filter((rect) => rect.y === 443).map((rect) => rect.color), key.written.filter((entry) => entry.y === 451).map((entry) => entry.color)], [[RED, GREEN], [DIM, DIM, VIOLET]], 'the key has a square for each way to choose, and the color of a marked sample');
  assert.deepEqual(JSON.stringify([drawn(timeline.duration).written, drawn(timeline.duration).rects]), JSON.stringify([drawn(timeline.duration + 60).written, drawn(timeline.duration + 60).rects]), 'the still picture is the frame the animation rests on');
});
