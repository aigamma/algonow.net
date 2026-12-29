// The lesson animation must replay the real choice: its trace is compared
// with the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, counts, overlap, numbers, overlapWithNumbers, agreement, first, agreed, promptY, lineY,
  X_NAME, X_FIRST, X_AGREED, X_BAR, BAR_W, BAR_H, X_SCORE, X_TEXT, X_PANEL, DOT, BLOCK_TOP, BLOCK, LINE, W, H } from '../scenarios/keep-the-sample-the-others-agree-with/visuals/agreedSampleModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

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
// A context that writes down the text and the rectangles that are drawn, with their color, and the rings.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, strokes };
}
// The picture at rest, which a reader who asks for less motion sees, and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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

// ------------------------------------------------------------------ motion
// A number to four places; a moment in a step; a progress within a billionth of its start or of its end is that start or that end; the step at t; and a ring
// of a step at t. A ring closes from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
const when = (kind, seconds) => beatOf(kind).start + seconds;
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, t) !== of) return [];
  const local = t - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
// The picture in motion at t, worked out here from the picture at rest at t and from the trace. Every text between the heading and the key, and every track
// and square, fades in as it does at rest and rises DROP px into its place as it does; the bars grow with the ease of their step, where at rest they grow at
// an even pace. Rings close: violet on the text of each sample that a person marked as off, 3.7 seconds into the step of the samples, once every line has
// come; red on the text of the first sample of a prompt that was marked as off, and green on the text of the sample that is kept, in their steps, at
// 0.5 + 2.0 (b + 1) / n seconds for the b-th of the n prompts, as its square has come; white on the overlap of the first pair of the first prompt that shares
// words, 3.2 seconds into the step of the overlaps, once every overlap has come; violet on the agreement of each marked sample, 2.6 seconds into the step of
// the agreement, once the bars have grown, and white on the mean 3.4 seconds in, once it has come; and red and green on the two results 1.0 and 1.9 seconds
// into their step, and amber on the result of the practice variation 1.1 seconds into its step, once each has come. A ring stands 3 px around a text, at
// 0.6 em a character, from half a pixel more than the size of the text over its foot to 3 px under it.
function inMotion(c, t) {
  const now = c.of(t), still = drawn(t, c.of), rise = (p) => DROP * (1 - ease(p));
  const texts = still.written.filter((each) => each.y > 60 && each.y < 440).map((each) => [each.text, each.x, each.y + rise(each.alpha), each.color, each.alpha]);
  const rects = still.rects.filter((each) => each.y > 60 && each.y < 430).map((each) => {
    if (each.color !== INK) return [each.x, each.y + rise(each.alpha), each.w, each.h, each.color, each.alpha];
    const [block, place] = lineOf(each.y + 7);
    return [each.x, each.y, BAR_W * c.trace.rows[block].samples[place].agreement * ease(now.bars), each.h, each.color, each.alpha];
  });
  const textAt = (x, y) => still.written.find((each) => each.x === x && near(each.y, y));
  const box = (entry) => { const size = entry.x === X_SCORE || entry.x === X_PANEL ? 9.5 : 10.5; return [entry.x - 3, entry.y - size - 0.5, 0.6 * size * entry.text.length + 6, size + 3.5]; };
  const rings = [], count = c.trace.prompts, top = c.trace.rows[0], add = (kind, start, x, y, color) => { const entry = textAt(x, y); if (entry) rings.push(...ringAt(c.line, t, kind, start, box(entry), color)); };
  c.trace.rows.forEach((row, block) => {
    const came = 0.5 + 2.0 * (block + 1) / count;
    row.samples.forEach((sample, place) => { if (sample.off) { add('samples', 3.7, X_TEXT, lineY(block, place), VIOLET); add('agreement', 2.6, X_SCORE, lineY(block, place), VIOLET); } });
    if (row.samples[row.first].off) add('first', came, X_TEXT, lineY(block, row.first), RED);
    add('agreed', came, X_TEXT, lineY(block, row.agreed), GREEN);
  });
  const shared = top.pairs.findIndex((pair) => pair.both > 0);
  if (shared >= 0) add('overlap', 3.2, X_PANEL, lineY(0, shared), INK);
  add('agreement', 3.4, X_PANEL, promptY(1), INK);
  [['totals', 1.0, 386, RED], ['totals', 1.9, 404, GREEN], ['practice', 1.1, 422, AMBER]].forEach(([kind, start, y, color]) => add(kind, start, X_NAME, y, color));
  return [texts, rects, rings].map((list) => list.map((entry) => entry.map(four)));
}
// What the figure draws, in the same form: every text between the heading and the key, every box over the key but the ground, and every ring; and parts of it.
const formOf = (out) => [out.written.filter((each) => each.y > 60 && each.y < 440).map((each) => [each.text, each.x, each.y, each.color, each.alpha]), out.rects.filter((each) => each.y > 60 && each.y < 430).map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
  out.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width])].map((list) => list.map((entry) => entry.map(four)));
const seenIn = (c, t) => formOf(moving(t, c.of));
const sayAt = (picture, text) => picture.written.filter((entry) => entry.text === text).map((entry) => [entry.x, entry.y, entry.color, entry.alpha].map(four));
const ringsOf = (picture) => picture.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width].map(four));
const boxesOf = (picture, keep) => picture.rects.filter(keep).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, rect.alpha].map(four));
const trackAt = (picture, y) => boxesOf(picture, (rect) => rect.color === BAND && rect.y > y - 8 && rect.y < y + 2);
const barOf = (picture, y) => boxesOf(picture, (rect) => rect.color === INK && rect.x === X_BAR && near(rect.y, y - 7)).map((rect) => rect[2]);
const squareOf = (picture, x, color) => boxesOf(picture, (rect) => rect.x === x && rect.color === color && rect.w === DOT && rect.y > 60 && rect.y < 430);
const [SHIPPED, RULE, PRACTICE] = ['as shipped, the first sample: 2 of 4 kept samples were marked as off', 'by agreement: 0 of 4 kept samples were marked as off', 'practice: texts with different numbers do not agree: 0 of 4 kept samples were marked as off, and not 1'];
// The lesson, and four other runs: the first two prompts, so that the lines and the squares are paced over other counts; the second prompt first, so that
// the pair that shares words is the first of the panel and the mean is that of the first sample; other samples marked as off, so that a kept sample is
// marked, the first sample of the second prompt has a red ring, and a marked sample has an agreement above 0; and two samples for each prompt, so that a
// prompt has one pair and the lines are paced over eight.
const otherRun = (changes) => { const given = { ...data, ...changes }, traced = buildTrace(given), line = buildTimeline(traced); return { given, trace: traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const LESSON = { given: data, trace, line: timeline, of: scene };
const OTHERS = { 'the first two prompts': otherRun({ samples: data.samples.slice(0, 2) }), 'the second prompt first': otherRun({ samples: [data.samples[1], data.samples[0], ...data.samples.slice(2)] }),
  'other samples marked as off': otherRun({ off: ['A refund takes 5 business days.', 'You can change your plan in the settings.', 'Use the reset link on the sign in page.'] }),
  'two samples for each prompt': otherRun({ samples: data.samples.map(([prompt, samples]) => [prompt, samples.slice(1)]) }) };
// What the other runs are: how many prompts and lines, how many kept samples were marked as off as shipped and by agreement, the first pair of the first
// prompt that shares words and the sample of it that is kept, and how many samples were marked as off; and fewer moments than the lesson and the other runs
// have with a ring, and with a text, a track, a bar, or a square in motion.
const FACTS = [[2, 6, 1, 0, 2, 1, 1], [4, 12, 2, 0, 0, 0, 3], [4, 12, 1, 3, 2, 1, 3], [4, 8, 0, 0, 0, 0, 1]], RINGED = 900, CHANGING = 1500;

test('in motion each line rises into its place as it fades in, with the prompt over its first line, and violet rings close on the samples that a person marked as off once every line has come', () => {
  const coming = moving(1.0), next = moving(1.4);
  assert.deepEqual([sayAt(coming, 'A refund usually takes 5 business days.'), trackAt(coming, lineY(0, 2)), sayAt(coming, 'A refund takes 5 business days.'), sayAt(next, 'Can I change my plan?'), sayAt(next, 'You can change your plan in the settings.'), trackAt(next, lineY(1, 0))],
    [[[210, 137.5, INK, 0.25]], [[62, 130.5, 100, 6, BAND, 0.25]], [[210, 114, INK, 1]], [[28, 152.5, DIM, 0.75]], [[210, 168.5, INK, 0.75]], [[62, 161.5, 100, 6, BAND, 0.75]]]);
  assert.deepEqual([ringsOf(moving(3.65)), ringsOf(moving(3.85)), ringsOf(moving(4.3))[0]],
    [[], [[204, 84, 282.9, 20, VIOLET, 1, 1.5], [204, 256, 257.7, 20, VIOLET, 1, 1.5], [204, 294, 264, 20, VIOLET, 1, 1.5]], [207, 87, 276.9, 14, VIOLET, 0.375, 1.5]]);
});

test('in motion each red square rises into its place as it fades in, and a red ring closes on the first sample of a prompt that was marked as off as its square has come', () => {
  assert.deepEqual([squareOf(moving(when('first', 0.75)), X_FIRST, RED), squareOf(moving(when('first', 1.6)), X_FIRST, RED)[2], ringsOf(moving(when('first', 0.95))), ringsOf(moving(when('first', 1.15))), ringsOf(moving(when('first', 2.65)))],
    [[[28, 94, 8, 8, RED, 0.5]], [28, 237.744, 8, 8, RED, 0.2], [], [[204, 84, 282.9, 20, RED, 1, 1.5]], [[204, 294, 264, 20, RED, 1, 1.5]]]);
});

test('in motion the overlaps rise in, and a white ring closes on the pair that shares words once every overlap has come', () => {
  const coming = moving(when('overlap', 1.0));
  assert.deepEqual([sayAt(coming, 'the overlaps of the first prompt'), sayAt(coming, 'samples 1 and 2: 0 of 13 words, 0.00'), ringsOf(moving(when('overlap', 3.15))), ringsOf(moving(when('overlap', 3.35)))],
    [[[610, 83.6875, DIM, 0.625]], [[610, 99.6875, INK, 0.625]], [], [[604, 117, 211.5, 19, INK, 1, 1.5]]]);
});

test('in motion the bars grow with the ease of their step and their numbers rise in; violet rings close on the agreement of each marked sample, and a white ring on the mean once it has come', () => {
  const growing = moving(when('agreement', 0.9));
  assert.deepEqual([barOf(growing, lineY(1, 0)), barOf(growing, lineY(0, 1)), sayAt(growing, '0.69'), ringsOf(moving(when('agreement', 2.75))), sayAt(moving(when('agreement', 3.05)), 'sample 2: (0.00 + 0.86) / 2 = 0.43'),
    ringsOf(moving(when('agreement', 3.05))), ringsOf(moving(when('agreement', 3.55)))],
    [[4.3403], [2.6786], [[170, 175.5, DIM, 0.25]], [[164, 85, 34.8, 19, VIOLET, 1, 1.5], [164, 257, 34.8, 19, VIOLET, 1, 1.5], [164, 295, 34.8, 19, VIOLET, 1, 1.5]], [[610, 156, INK, 0.5]],
      [[167, 88, 28.8, 13, VIOLET, 0.75, 1.5], [167, 260, 28.8, 13, VIOLET, 0.75, 1.5], [167, 298, 28.8, 13, VIOLET, 0.75, 1.5]], [[604, 139, 205.8, 19, INK, 1, 1.5]]]);
});

test('in motion each green square rises in and a green ring closes on the sample that it keeps, and the results rise in, each with its ring once it has come', () => {
  const kept = moving(when('agreed', 1.15));
  assert.deepEqual([squareOf(kept, X_AGREED, GREEN), ringsOf(kept), ringsOf(moving(when('agreed', 2.15)))],
    [[[42, 106, 8, 8, GREEN, 1], [42, 167.136, 8, 8, GREEN, 0.3]], [[204, 100, 207.3, 20, GREEN, 1, 1.5]], [[207, 157, 264.3, 14, GREEN, 0.25, 1.5], [204, 224, 301.8, 20, GREEN, 1, 1.5]]]);
  assert.deepEqual([sayAt(moving(when('totals', 0.75)), SHIPPED), ringsOf(moving(when('totals', 1.15))), sayAt(moving(when('totals', 1.65)), RULE), ringsOf(moving(when('totals', 2.05))), sayAt(moving(when('practice', 0.85)), PRACTICE), ringsOf(moving(when('practice', 1.25)))],
    [[[28, 390, RED, 0.5]], [[22, 372, 440.4, 20, RED, 1, 1.5]], [[28, 408, GREEN, 0.5]], [[22, 390, 339.6, 20, GREEN, 1, 1.5]], [[28, 426, AMBER, 0.5]], [[22, 408, 654.6, 20, AMBER, 1, 1.5]]]);
});

test('in motion every text, track, bar, square, and ring is where it is worked out here, every 0.02 s of the lesson and every 0.05 s of four other runs', () => {
  assert.deepEqual(Object.values(OTHERS).map((c) => [c.trace.prompts, c.trace.rows.reduce((sum, row) => sum + row.samples.length, 0), c.trace.shipped, c.trace.ruled, c.trace.rows[0].pairs.findIndex((pair) => pair.both > 0), c.trace.rows[0].agreed,
    c.trace.rows.reduce((sum, row) => sum + row.samples.filter((sample) => sample.off).length, 0)]), FACTS);
  let samples = 0, ringed = 0, changing = 0;
  for (const [name, c, every] of [['the lesson', LESSON, 0.02], ...Object.entries(OTHERS).map(([name_, run]) => [name_, run, 0.05])]) {
    for (let i = 0; i * every <= c.line.duration + 1e-9; i += 1) {
      const t = Math.min(i * every, c.line.duration), wanted = inMotion(c, t);
      assert.deepEqual(seenIn(c, t), wanted, `${name} at ${t}`);
      samples += 1;
      ringed += wanted[2].length > 0 ? 1 : 0;
      changing += JSON.stringify([wanted[0], wanted[1]]) !== JSON.stringify(formOf(drawn(t, c.of)).slice(0, 2)) ? 1 : 0;
    }
  }
  assert.deepEqual([samples, ringed > RINGED, changing > CHANGING], [1551 + 4 * 621, true, true], `${samples} moments, ${ringed} with a ring, and ${changing} with a text, a track, a bar, or a square in motion`);
});

test('every step starts and ends on the picture at rest, for the lesson and for the other runs; and at rest a line, a square, and a text stand in their places as they fade in, the bars grow at an even pace, and no ring is drawn', () => {
  for (const c of [LESSON, ...Object.values(OTHERS)]) {
    for (const t of [...c.line.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.001]), c.line.duration]) {
      const now = moving(t, c.of), still = drawn(t, c.of);
      assert.deepEqual([now.written, now.rects, now.strokes], [still.written, still.rects, []], `at ${t}`);
    }
  }
  for (let i = 0; i * 0.05 <= timeline.duration; i += 1) assert.equal(drawn(i * 0.05).calls.has('rect'), false, `at ${i * 0.05}`);
  const coming = drawn(1.0), growing = drawn(when('agreement', 0.9));
  assert.deepEqual([sayAt(coming, 'A refund usually takes 5 business days.'), trackAt(coming, lineY(0, 2)), squareOf(drawn(when('first', 0.75)), X_FIRST, RED), sayAt(drawn(when('overlap', 1.0)), 'samples 1 and 2: 0 of 13 words, 0.00'),
    barOf(growing, lineY(1, 0)), barOf(growing, lineY(0, 1)), sayAt(growing, '0.69'), sayAt(drawn(when('totals', 0.75)), SHIPPED)],
    [[[210, 130, INK, 0.25]], [[62, 123, 100, 6, BAND, 0.25]], [[28, 90, 8, 8, RED, 0.5]], [[610, 98, INK, 0.625]], [17.3611], [10.7143], [[170, 168, DIM, 0.25]], [[28, 386, RED, 0.5]]]);
});
