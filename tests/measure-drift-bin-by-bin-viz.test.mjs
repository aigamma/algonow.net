// The lesson animation must replay the real comparison: its trace is compared
// with the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, mean, meansApart, shares, parts, psi, names, sharesByName, percent, verdict, xOfTokens, binLeft, barX,
  X_NAME, X0, PX, BIN_TOKENS, BIN_W, BAR_W, BAR_LEFT, BAR_GAP, BASE, SCALE, MEAN_Y, PART_Y, PART_H, PART_SCALE, W, H } from '../scenarios/measure-drift-bin-by-bin/visuals/binDriftModel.js';

const at = (relative) => new URL(`../scenarios/measure-drift-bin-by-bin/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('lengths.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', SLATE = '#8696b8', VIOLET = '#b78cff';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const BEFORE = [0.1, 0.3, 0.4, 0.15, 0.05];
const NOW = [0.35, 0.15, 0.1, 0.1, 0.3];
const PARTS = [0.313191, 0.103972, 0.415888, 0.020273, 0.44794];
const BINS = ['under 100', '100 to 199', '200 to 299', '300 to 399', '400 and up'];
const total = (values) => values.reduce((sum, value) => sum + value, 0);
// Counts as a plain list of lengths, one entry for each prompt.
const spreadOut = (counts) => counts.flatMap(([length, count]) => new Array(count).fill(length));
// The shares another way: walk the edges for every single prompt, and stop at the first edge that it has not reached.
function sharesAnotherWay(lengths, edges) {
  const inBin = new Array(edges.length + 1).fill(0);
  for (const length of lengths) {
    let bin = 0;
    while (bin < edges.length && length >= edges[bin]) bin += 1;
    inBin[bin] += 1;
  }
  return inBin.map((count) => count / lengths.length);
}
// The index another way: the sum of two relative entropies, one in each direction.
function psiAnotherWay(one, other, floor) {
  const before = one.map((share) => Math.max(share, floor));
  const now = other.map((share) => Math.max(share, floor));
  return total(now.map((share, index) => share * Math.log(share / before[index]))) + total(before.map((share, index) => share * Math.log(share / now[index])));
}
// Seeded counts for the comparison: lengths in steps of ten up to 600, some of them on an edge, and some bins empty.
function countsOf(seed, entries, upTo) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const counts = new Map();
  for (let entry = 0; entry < entries; entry += 1) counts.set(10 * next(upTo / 10 + 1), 1 + next(40));
  return [...counts.entries()];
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
// The parts of the picture: the bars of one set, the marks of the two means, and the bars of the parts.
const barsOf = (picture, color) => picture.rects.filter((rect) => rect.w === BAR_W && rect.color === color && near(rect.y + rect.h, BASE)).sort((one, other) => one.x - other.x);
const marksOf = (picture) => picture.rects.filter((rect) => rect.w === 2 && rect.h === 14 && near(rect.y, MEAN_Y - 14));
const partsOf = (picture) => picture.rects.filter((rect) => rect.h === PART_H && rect.color === GREEN && near(rect.y, PART_Y)).sort((one, other) => one.x - other.x);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([shares(data.training, data.edges), shares(data.live, data.edges), parts(BEFORE, NOW, data.floor).map((part) => Math.round(1e6 * part) / 1e6), mean(data.training), mean(data.live), names(data.edges)], [BEFORE, NOW, PARTS, 220.4, 222.5, BINS]);
  const sets = [data.training, data.live, countsOf(1, 12, 600), countsOf(2, 30, 600), countsOf(3, 5, 200), countsOf(4, 40, 450), [[100, 1], [99, 1], [400, 1], [0, 1]]];
  for (const counts of sets) {
    const given = JSON.stringify(counts);
    const lengths = spreadOut(counts);
    assert.deepEqual(shares(counts, data.edges), sharesAnotherWay(lengths, data.edges));
    assert.ok(near(mean(counts), total(lengths) / lengths.length) && near(total(shares(counts, data.edges)), 1));
    for (const other of sets) {
      const [one, two] = [shares(counts, data.edges), shares(other, data.edges)];
      const index = psi(one, two, data.floor);
      assert.ok(Math.abs(index - psiAnotherWay(one, two, data.floor)) < 1e-9 && Math.abs(index - psi(two, one, data.floor)) < 1e-9 && index >= 0, 'the index equals the one made another way, is the same both ways round, and is never below 0');
      assert.ok(parts(one, two, data.floor).every((part) => part >= 0));
    }
    assert.equal(psi(shares(counts, data.edges), shares(counts, data.edges), data.floor), 0);
    assert.equal(JSON.stringify(counts), given, 'the counts that are handed in are not changed');
  }
  assert.ok(sets.some((counts) => shares(counts, data.edges).includes(0)), 'the seeded counts hold an empty bin, so the floor is tested');
  assert.deepEqual([shares([[100, 1], [99, 1], [400, 1], [0, 1]], data.edges), parts([0.5, 0.5], [1, 0], 0.001).map((part) => part.toFixed(6)), names([100]), names([10, 20]), meansApart([[100, 1]], [[120, 1]]).toFixed(6), meansApart([[120, 1]], [[100, 1]]).toFixed(6)],
    [[0.5, 0.25, 0, 0, 0.25], ['0.346574', '3.101089'], ['under 100', '100 and up'], ['under 10', '10 to 19', '20 and up'], '0.200000', '0.166667']);
  assert.deepEqual([sharesByName([['de', 10], ['en', 90]], [['de', 10], ['en', 60], ['ja', 30]]), sharesByName([['de', 20], ['en', 80]], [['en', 100]]), sharesByName([['en', 50], ['de', 50]], [['de', 20], ['en', 80]]), sharesByName([['de', 10], ['en', 90]], [['de', 10], ['en', 60], ['ja', 30]], true)],
    [[['de', 'en', 'ja'], [0.1, 0.9, 0], [0.1, 0.6, 0.3]], [['de', 'en'], [0.2, 0.8], [0, 1]], [['de', 'en'], [0.5, 0.5], [0.2, 0.8]], [['de', 'en'], [0.1, 0.9], [0.1, 0.6]]]);
  assert.deepEqual([data.edges, data.meanLimit, data.psiLimit, data.floor, total(data.training.map(([, count]) => count)), total(data.live.map(([, count]) => count))], [[100, 200, 300, 400], 0.1, 0.25, 0.001, 2000, 200], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['means', 'shipped', 'training', 'live', 'parts', 'index', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The mean length of the 2000 training prompts is 220.4 tokens, and the mean of the 200 live prompts of one day is 222.5', 'they are 1.0% apart, and there is no alert at 10%',
    '10% of the prompts are under 100 tokens, 40% are 200 to 299, and 5% are 400 and up', '35% of its prompts are under 100 tokens and 30% are 400 and up, and only 10% are 200 to 299',
    '0.313 for the first bin, 0.416 for the middle one, and 0.448 for the last', 'a population stability index of 1.301: an alert at 0.25', 'A language that only the live data has, ja, is a bin too: the index is 0.771 where it was 0.025']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['training: 2000 prompts, mean length 220.4 tokens', 'live:     200 prompts, mean length 222.5 tokens', 'as shipped, the means are 1.0% apart: no alert at 10%', 'under 100   10%       35%    0.313', '200 to 299  40%       10%    0.416',
    '400 and up  5%        30%    0.448', 'population stability index: 1.301, alert at 0.25']) assert.ok(output.includes(printed), printed);
  for (const printed of ['training: 2000 prompts in 3 languages; live: 200 prompts in 4 languages', 'ja        0%        15%    0.747', 'population stability index: 0.771, alert at 0.25']) assert.ok(practiceOutput.includes(printed), printed);
  assert.deepEqual([percent(0.35), percent(0.009528, 1), percent(0.1), verdict(true), verdict(false)], ['35%', '1.0%', '10%', 'alert', 'no alert']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the two means stand side by side on one axis of tokens, and the bins stand on the same axis', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(marksOf(end).map((rect) => [rect.x, rect.color]), [[xOfTokens(220.4) - 1, SLATE], [xOfTokens(222.5) - 1, VIOLET]]);
  assert.ok(near(xOfTokens(222.5) - xOfTokens(220.4), 2.1 * PX) && xOfTokens(222.5) - xOfTokens(220.4) < 3, 'the two marks are less than three pixels apart');
  assert.ok(end.written.some((entry) => entry.text === 'training 220.4' && near(entry.x, xOfTokens(220.4) - 8) && entry.align === 'right' && entry.color === SLATE && near(entry.y, MEAN_Y - 8)));
  assert.ok(end.written.some((entry) => entry.text === 'live 222.5' && near(entry.x, xOfTokens(222.5) + 8) && entry.align === 'left' && entry.color === VIOLET && near(entry.y, MEAN_Y - 8)));
  assert.deepEqual(end.written.filter((entry) => entry.color === RED && entry.y < 200).map((entry) => [entry.text, entry.x, entry.y]), [['1.0% apart', X_NAME, MEAN_Y + 8], ['no alert at 10%', X_NAME, MEAN_Y + 22]]);
  for (let edge = 0; edge <= 5; edge += 1) {
    assert.ok(near(binLeft(edge), xOfTokens(edge * BIN_TOKENS)), 'a bin starts where its first token stands on the axis');
    assert.ok(end.written.some((entry) => entry.text === (edge === 5 ? '500 tokens' : `${edge * 100}`) && near(entry.x, binLeft(edge)) && near(entry.y, MEAN_Y + 16)), `the edge at ${edge * 100} tokens`);
    assert.ok(end.rects.some((rect) => near(rect.x, binLeft(edge)) && rect.w === 1 && rect.h === 4 && near(rect.y, MEAN_Y)));
  }
  assert.ok(near(xOfTokens(0), X0) && near(BIN_W, BIN_TOKENS * PX) && xOfTokens(500) <= W - 100 && X0 - X_NAME > 120);
  const mid = (index) => binLeft(index) + BIN_W / 2;
  assert.ok(xOfTokens(220.4) > binLeft(2) && xOfTokens(222.5) < mid(2), 'both means lie in the first half of the middle bin');
});

test('every bin has a bar for each set, as high as its share', () => {
  const end = drawn(timeline.duration);
  [[BEFORE, SLATE, 0], [NOW, VIOLET, 1]].forEach(([set, color, which]) => {
    const bars = barsOf(end, color);
    assert.equal(bars.length, 5, 'five bins, five bars');
    set.forEach((share, index) => {
      assert.ok(near(bars[index].x, barX(index, which)) && near(bars[index].h, share * SCALE), `the bar of bin ${index} is as high as ${share}`);
      assert.ok(end.written.some((entry) => entry.text === percent(share) && near(entry.x, barX(index, which) + BAR_W / 2) && near(entry.y, BASE - share * SCALE - 5) && entry.color === color && entry.align === 'center'), `${percent(share)} over the bar of bin ${index}`);
      assert.ok(barX(index, which) >= binLeft(index) && barX(index, which) + BAR_W <= binLeft(index) + BIN_W, 'the bar stands inside its bin');
    });
  });
  BINS.forEach((name, index) => assert.ok(end.written.some((entry) => entry.text === name && near(entry.x, binLeft(index) + BIN_W / 2) && near(entry.y, BASE + 16)), name));
  const heights = (color) => barsOf(end, color).map((rect) => rect.h);
  const [training, live] = [heights(SLATE), heights(VIOLET)];
  assert.ok(training[2] === Math.max(...training) && training[0] < training[1] && training[3] > training[4], 'the training bars form a hill');
  assert.ok(live[0] === Math.max(...live) && live[4] > live[3] && live[2] === Math.min(...live), 'the live bars are high at both ends and low in the middle');
  assert.ok(near(barX(0, 1) - barX(0, 0), BAR_W + BAR_GAP) && near(barX(0, 0) - binLeft(0), BAR_LEFT) && near(BIN_W - 2 * BAR_W - BAR_GAP, 2 * BAR_LEFT) && BASE - 0.4 * SCALE > MEAN_Y + 30, 'the pair of bars is centered in its bin, and the highest bar stays under the axis of the means');
});

test('under each bin a green bar is as wide as what the bin adds to the index', () => {
  const end = drawn(timeline.duration);
  const bars = partsOf(end);
  assert.equal(bars.length, 5);
  PARTS.forEach((part, index) => {
    assert.ok(near(bars[index].w, part * PART_SCALE) && near(bars[index].x + bars[index].w / 2, binLeft(index) + BIN_W / 2), `the part of bin ${index}, centered under it`);
    assert.ok(end.written.some((entry) => entry.text === part.toFixed(3) && near(entry.x, binLeft(index) + BIN_W / 2) && near(entry.y, PART_Y + 24) && entry.color === INK), `${part.toFixed(3)} under bin ${index}`);
    assert.ok(bars[index].w <= BIN_W, 'a part stays inside its bin');
  });
  const widths = bars.map((rect) => rect.w);
  assert.deepEqual([widths.indexOf(Math.max(...widths)), widths.indexOf(Math.min(...widths))], [4, 3], 'the last bin adds most, and the fourth least');
  assert.ok(Math.abs(total(PARTS) - 1.301264) < 1e-5 && PART_Y > BASE + 20 && PART_Y + 24 < 384 - 12, 'the parts add up to the index');
  assert.ok(end.written.some((entry) => entry.text === 'adds to the index' && entry.x === X_NAME && entry.color === GREEN));
});

test('the steps come in order: the means, what shipped says, the training shares, the live shares, and the parts', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.liveMean > 0) assert.equal(now.trainingMean, 1, where);
    if (now.meanVerdict > 0) assert.equal(now.liveMean, 1, where);
    if (now.trainingBars > 0) assert.equal(now.meanVerdict, 1, where);
    if (now.liveBars > 0) assert.ok(near(now.trainingBars, 5), where);
    if (now.parts > 0) assert.ok(near(now.liveBars, 5), where);
    if (now.shippedLine > 0) assert.ok(near(now.parts, 5), where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('means'));
  assert.deepEqual([marksOf(first).length, first.written.filter((entry) => entry.color === RED).length, barsOf(first, SLATE).length, barsOf(first, VIOLET).length, partsOf(first).length], [2, 0, 0, 0, 0], 'at first the two means, and no verdict yet');
  assert.deepEqual(drawn(endOf('shipped')).written.filter((entry) => entry.color === RED).map((entry) => entry.text), ['1.0% apart', 'no alert at 10%']);
  // The training bars grow bin by bin: at this moment two bins are full, and the third is halfway up.
  const growing = drawn(beatOf('training').start + 0.5 + 1.4);
  assert.ok(near(scene(beatOf('training').start + 0.5 + 1.4).trainingBars, 2.5));
  assert.deepEqual([barsOf(growing, SLATE).map((rect) => rect.h.toFixed(3)), barsOf(growing, VIOLET).length], [[(0.1 * SCALE).toFixed(3), (0.3 * SCALE).toFixed(3), (0.4 * SCALE / 2).toFixed(3)], 0]);
  const trained = drawn(endOf('training'));
  assert.deepEqual([barsOf(trained, SLATE).length, barsOf(trained, VIOLET).length, partsOf(trained).length], [5, 0, 0]);
  const lived = drawn(endOf('live'));
  assert.deepEqual([barsOf(lived, VIOLET).length, partsOf(lived).length, lived.written.filter((entry) => entry.y > 370 && entry.y < 430).length, lived.written.find((entry) => entry.text === 'adds to the index').color], [5, 0, 0, DIM]);
  const adding = drawn(beatOf('parts').start + 0.5 + 1.5);
  assert.deepEqual([partsOf(adding).length, adding.written.filter((entry) => /^0\.\d{3}$/.test(entry.text)).map((entry) => entry.text)], [3, ['0.313', '0.104', '0.416']], 'the parts come in bin by bin');
});

test('the final scene holds the means, the bars, the parts, and the three lines, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.trainingMean, end.liveMean, end.meanVerdict, end.trainingBars, end.liveBars, end.parts, end.shippedLine, end.ruleLine, end.practiceLine], [1, 1, 1, 5, 5, 5, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.trainingMean, now.liveMean, now.meanVerdict, now.trainingBars, now.liveBars, now.parts, now.shippedLine, now.ruleLine, now.practiceLine];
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
  for (const text of ['the lengths of the training prompts and of one live day: the two means, and the five bins', 'a pair of bars is one bin: the share of the training prompts in it, and the share of the live prompts',
    'the means', 'the shares', 'adds to the index', 'training 220.4', 'live 222.5', '1.0% apart', 'no alert at 10%', '500 tokens',
    'as shipped, by the mean: 220.4 and 222.5 tokens, 1.0% apart, no alert at 10%', 'bin by bin: the parts add up to a population stability index of 1.301, alert at 0.25',
    'practice: a language that only the live data has is a bin too; the index is 0.771 where it was 0.025',
    'training: 2000 prompts', 'one live day: 200 prompts', 'what a bin adds to the index']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => /^\d+%$/.test(text)).length, texts.filter((text) => /^0\.\d{3}$/.test(text)).length, texts.filter((text) => text === '10%').length], [10, 5, 3], 'a share over each of the ten bars, and a part under each of the five bins');
  assert.deepEqual(written.filter((entry) => entry.y > 370 && entry.y < 430).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  assert.deepEqual(JSON.stringify(drawn(timeline.duration).written), JSON.stringify(drawn(timeline.duration + 60).written), 'the still picture is the frame the animation rests on');
});
