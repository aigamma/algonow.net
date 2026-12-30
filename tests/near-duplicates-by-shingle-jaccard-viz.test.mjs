// The lesson animation must replay the real shingle comparison: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, comparedOf, kindsOf, wordsOf, wordShingles, charShingles, jaccard, nearDuplicates, W, H } from '../scenarios/near-duplicates-by-shingle-jaccard/visuals/shingleModel.js';
import { DROP, LX, LY, ROW_H, CELL, PX, PY, PW, COLOR, cellAt, f2 } from '../scenarios/near-duplicates-by-shingle-jaccard/visuals/shingleModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/near-duplicates-by-shingle-jaccard/python/fixtures/records.json');
const expected = read('../scenarios/near-duplicates-by-shingle-jaccard/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.pairs.map((pair) => pair.jaccard), [0.625, 0, 0.928571, 0.307692, 0, 0.588235, 0.307692, 0, 0, 0.285714]);
  assert.deepEqual(trace.decisions.map((d) => d.action), ['kept', 'dropped', 'kept', 'dropped', 'kept']);
  assert.equal(trace.practice.pairs[0].jaccard, 0.793103);
  assert.deepEqual(wordsOf('Restart the worker, then set'), ['restart', 'the', 'worker', 'then', 'set']);
  assert.equal(wordShingles(data.records[0].text, 3).size, 13);
  assert.equal(charShingles(data.records[0].text, 5).size, 79);
  assert.equal(wordShingles('one two', 3).size, 0);
  assert.equal(jaccard(new Set(['a', 'b']), new Set(['b', 'c'])), 1 / 3);
  assert.throws(() => nearDuplicates([{ id: 'r9', text: 'Restart it.' }], wordShingles, 3, 0.5), /too short/);
});

test('the timeline is a reading pace and complete: no beat under a second, about thirty five seconds in all', () => {
  assert.ok(timeline.duration >= 28 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'pair')) assert.ok(beat.duration >= 1.5 && beat.duration <= 2.5, 'a steady beat per pair');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'pair').length, 10);
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'decision').length, 5);
  assert.deepEqual(kinds.filter((kind) => kind !== 'pair' && kind !== 'decision'), ['intro', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured counts, similarities, and decisions, and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['r1 has 13', 'all 5 survived',
    'r1 and r2: 13 and 13 shingles, 10 shared, 16 in the union: 10 / 16 = 0.62, at or above 0.50: near-duplicates',
    'r1 and r5: 13 and 4 shingles, 4 shared, 13 in the union: 4 / 13 = 0.31, below 0.50',
    'r1 and r4: 13 and 14 shingles, 13 shared, 14 in the union: 13 / 14 = 0.93',
    'r1: nothing kept yet, so it is kept', 'r2: its best match among the kept records is r1 at 0.62, at or above 0.50: dropped as a near-duplicate of r1',
    'r5: its best match among the kept records scores 0.31, below 0.50: kept', 'Kept 3 of 5: r1, r3, r5',
    'r1 has 79 shingles instead of 13, and r1 versus r2 rises from 0.62 to 0.79', "sits in 3 of r1's 13 word shingles but in only 10 of its 79 character shingles"]) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, timeline.duration);
  assert.equal(end.computed, 10);
  assert.equal(end.decided, 5);
  assert.equal(end.practiceAlpha, 1);
  assert.equal(end.unit, 'characters');
  assert.equal(end.cells[0].value, 0.793103);
  assert.equal(end.records[0].shingles, 79);
  assert.deepEqual(end.records.map((record) => record.decision.action), ['kept', 'dropped', 'kept', 'dropped', 'kept']);
  assert.equal(end.finished, true);
});

test('each pair beat ends with its cell filled and each decision beat with its tag placed', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'pair')) {
    const scene = sceneAt(timeline, trace, beat.start + beat.duration - 0.01);
    assert.equal(scene.computed, beat.index + 1, `pair ${beat.index} computed`);
    assert.equal(scene.cells[beat.index].alpha, 1);
    assert.equal(scene.cells[beat.index].value, expected.pairs[beat.index].jaccard);
    assert.equal(scene.unit, 'words');
    const early = sceneAt(timeline, trace, beat.start + 0.1);
    assert.equal(early.computed, beat.index);
    assert.ok(early.records.filter((record) => record.highlighted).length === 2, 'both records of the pair are highlighted');
  }
  for (const beat of timeline.beats.filter((b) => b.kind === 'decision')) {
    const scene = sceneAt(timeline, trace, beat.start + beat.duration - 0.01);
    assert.equal(scene.decided, beat.index + 1);
    assert.deepEqual(scene.records[beat.index].decision, expected.decisions[beat.index]);
    assert.equal(scene.computed, 10);
  }
});

test('every sampled moment is consistent: cells and decisions only accumulate, captions present', () => {
  let computed = 0;
  let decided = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.computed >= computed && scene.decided >= decided, `progress went backwards at ${t}`);
    computed = scene.computed;
    decided = scene.decided;
    assert.equal(scene.cells.length, 10);
    assert.equal(scene.records.length, 5);
    for (const cell of scene.cells) assert.ok(cell.alpha >= 0 && cell.alpha <= 1);
    assert.ok(scene.practiceAlpha >= 0 && scene.practiceAlpha <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 4.5, 6, 9, 12.5, 16, 19.5, 21, 23, 25.5, 27.5, 29.5, 31, 33, 34.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, t), trace);
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The figure draws its boxes with roundRect where the canvas has one; here they fall back to rect, which the recorder measures.
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'roundRect' ? undefined : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  drawScene(ctx, sceneAt(timeline, trace, seconds), trace);
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visible = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
const beatsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
const moments = (beat, from = 0, to = beat.duration) => { const out = []; for (let local = from; local <= to + 1e-9; local += 0.02) out.push(beat.start + Math.min(local, beat.duration - 1e-6)); return out; };
const rowOf = (id) => Number(id.slice(1)) - 1;
const centerOf = (pair) => { const [x, y] = cellAt(pair); return [x + CELL / 2, y + CELL / 2 + 5]; };
const outlineOf = (drawn) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.ink && within(item.box[2] - item.box[0], CELL - 4));
// Values that go one way, toward `to`, from `from`.
const travels = (values, from, to, what) => {
  const sign = Math.sign(to - from) || 1;
  rising(values.map((value) => value * sign), what);
  assert.ok(within(values[0], from, 1e-6) && within(values[values.length - 1], to, 1e-6), `${what} goes from ${from} to ${to}`);
};

test('the records drop in one after another at the start', () => {
  const heights = trace.records.map(() => []);
  const firsts = trace.records.map(() => Infinity);
  for (const t of moments(beatsOf('intro')[0])) {
    const texts = visible(drawnAt(t));
    trace.records.forEach((record, index) => {
      const item = texts.find((candidate) => candidate.text.startsWith(`${record.id}  `) && within(candidate.x, LX));
      if (item) { heights[index].push(item.y); firsts[index] = Math.min(firsts[index], t); }
    });
  }
  heights.forEach((seen, index) => {
    rising(seen, `record ${index + 1}`);
    assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], LY + index * ROW_H), `record ${index + 1} is seen dropping into place`);
    if (index) assert.ok(firsts[index] > firsts[index - 1], `record ${index + 1} comes after record ${index}`);
  });
});

test('in each pair beat the marks of the two rows, and the outline of the cell, slide over from the pair before', () => {
  beatsOf('pair').forEach((beat) => {
    const pair = trace.pairs[beat.index];
    const before = trace.pairs[beat.index - 1] || pair;
    const rows = [[], []];
    const xs = [];
    const ys = [];
    for (const t of moments(beat, 0, 0.34)) {
      const drawn = drawnAt(t);
      const marks = drawn.paths.filter((item) => item.kind === 'fill' && item.color === COLOR.panel && within(item.box[0], LX - 8)).map((item) => (item.box[1] + 14 - LY) / ROW_H).sort((one, other) => one - other);
      assert.equal(marks.length, 2, `two rows are marked at ${t}`);
      marks.forEach((row, k) => rows[k].push(row));
      const outline = outlineOf(drawn);
      assert.equal(outline.length, 1, `one cell is outlined at ${t}`);
      xs.push(outline[0].box[0] - 2);
      ys.push(outline[0].box[1] - 2);
    }
    const what = `pair ${beat.index + 1} (${pair.a}, ${pair.b})`;
    travels(rows[0], rowOf(before.a), rowOf(pair.a), `${what}: the mark of ${pair.a}`);
    travels(rows[1], rowOf(before.b), rowOf(pair.b), `${what}: the mark of ${pair.b}`);
    travels(xs, cellAt(before)[0], cellAt(pair)[0], `${what}: the outline`);
    travels(ys, cellAt(before)[1], cellAt(pair)[1], `${what}: the outline`);
    if (before !== pair) assert.ok(distinct([...rows[0], ...rows[1], ...xs, ...ys]) >= 6, `${what}: the marks are seen moving`);
  });
});

test('in each pair beat the three bars grow one after another, the division drops in under them, and then the similarity travels from it into its cell', () => {
  const centers = trace.pairs.map(centerOf);
  beatsOf('pair').forEach((beat) => {
    const pair = trace.pairs[beat.index];
    const what = `pair ${beat.index + 1} (${pair.a}, ${pair.b})`;
    const counts = [trace.records[rowOf(pair.a)].shingles, trace.records[rowOf(pair.b)].shingles, pair.shared];
    const scale = (PW - 24) / pair.union;
    const sum = `${pair.shared} / ${pair.union} = `;
    const value = f2(pair.jaccard);
    const from = [PX + 12 + (sum.length + 2) * 6.6, PY + 138];
    const to = centerOf(pair);
    const widths = [[], [], []];
    const starts = [Infinity, Infinity, Infinity];
    const divisions = [];
    let divided = Infinity;
    const shares = [];
    let flying = -Infinity;
    let landed = Infinity;
    for (const t of moments(beat)) {
      const drawn = drawnAt(t);
      [PY + 46, PY + 76, PY + 106].forEach((y, k) => {
        const bar = drawn.rects.find((item) => within(item.x, PX + 12) && within(item.y, y) && item.h === 10);
        if (bar) { widths[k].push(bar.w); starts[k] = Math.min(starts[k], t); }
      });
      const texts = visible(drawn);
      const division = texts.find((item) => item.text === `${sum}${value}`);
      if (division) { divisions.push(division.y); divided = Math.min(divided, t); }
      for (const copy of texts.filter((item) => item.text === value && item.align === 'center')) {
        if (within(copy.x, to[0]) && within(copy.y, to[1])) { landed = Math.min(landed, t); continue; }
        if (centers.some(([x, y]) => within(copy.x, x) && within(copy.y, y))) continue;     // the same value in a cell scored before
        const share = (copy.x - from[0]) / (to[0] - from[0]);
        assert.ok(within(copy.y, from[1] + (to[1] - from[1]) * share, 1e-6), `${what}: the similarity travels in a straight line`);
        shares.push(share);
        flying = Math.max(flying, t);
      }
    }
    widths.forEach((seen, k) => {
      if (!counts[k]) return assert.ok(seen.every((width) => width === 0), `${what}: nothing shared, no bar`);
      rising(seen, `${what}: bar ${k + 1}`);
      assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], counts[k] * scale, 1e-6), `${what}: bar ${k + 1} is seen growing to its count`);
    });
    assert.ok(starts[0] < starts[1] && starts[1] < starts[2] && divided > starts[2], `${what}: the bars one after another, and then the division`);
    rising(divisions, `${what}: the division`);
    assert.ok(distinct(divisions) >= 5 && within(divisions[divisions.length - 1], PY + 138), `${what}: the division drops into place`);
    rising(shares, `${what}: the similarity`);
    assert.ok(distinct(shares) >= 5 && shares[shares.length - 1] > 0.95 && shares[0] < 0.1, `${what}: the similarity is seen travelling from the division to its cell`);
    assert.ok(flying > divided && landed > flying, `${what}: it leaves once the division is written, and the cell shows it only when it lands`);
  });
});

test('in each decision beat an outline grows on each cell near_duplicates compares, in the order the records were kept; the lower ones shrink away from the highest, and the tag drops in as the last one goes', () => {
  // Every outline drawn, as the pair whose cell it is centered on and its side.
  const outlinesOf = (drawn) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.ink)
    .map((item) => ({ cell: trace.pairs.findIndex((pair) => within(centerOf(pair)[0], (item.box[0] + item.box[2]) / 2, 1e-6) && within(centerOf(pair)[1] - 5, (item.box[1] + item.box[3]) / 2, 1e-6)), side: item.box[2] - item.box[0] }));
  beatsOf('decision').forEach((beat) => {
    const decision = trace.decisions[beat.index];
    const compared = trace.decisions.slice(0, beat.index).filter((each) => each.action === 'kept').map((each) => trace.pairs.findIndex((pair) => pair.a === each.id && pair.b === decision.id));
    const highest = compared.reduce((best, cell) => (best === null || trace.pairs[cell].jaccard > trace.pairs[best].jaccard ? cell : best), null);
    if (decision.action === 'dropped') assert.equal(trace.pairs[highest].a, decision.match, `${decision.id}: the highest is the record it traces to`);
    const sides = new Map(compared.map((cell) => [cell, []]));
    const firsts = new Map();
    const lasts = new Map();
    const label = decision.action === 'kept' ? 'kept' : `dropped: ${f2(decision.score)} of ${decision.match}`;
    const rowY = LY + beat.index * ROW_H;
    const ys = [];
    let tagged = Infinity;
    for (const t of moments(beat)) {
      const drawn = drawnAt(t);
      for (const { cell, side } of outlinesOf(drawn)) {
        assert.ok(sides.has(cell), `${decision.id}: an outline only on a cell the walk compares (seen on pair ${cell} at ${t})`);
        sides.get(cell).push(side);
        if (!firsts.has(cell)) firsts.set(cell, t);
        lasts.set(cell, t);
      }
      const tag = visible(drawn).find((item) => item.text === label && within(item.x, LX + 418) && item.y <= rowY + 1e-9 && item.y >= rowY - DROP - 1e-9);
      if (tag) { ys.push(tag.y); tagged = Math.min(tagged, t); }
    }
    compared.forEach((cell, k) => {
      const seen = sides.get(cell);
      const top = seen.indexOf(Math.max(...seen));
      rising(seen.slice(0, top + 1), `${decision.id}: the outline on pair ${cell} growing`);
      rising(seen.slice(top).map((side) => -side), `${decision.id}: the outline on pair ${cell} shrinking`);
      assert.ok(within(seen[top], CELL - 4, 1e-6) && distinct(seen) >= 5, `${decision.id}: the outline on pair ${cell} is seen growing to the cell and going`);
      if (k) assert.ok(firsts.get(cell) > firsts.get(compared[k - 1]), `${decision.id}: in the order the records were kept`);
      if (cell !== highest) assert.ok(lasts.get(cell) < tagged, `${decision.id}: a lower outline is gone before the tag comes`);
    });
    if (highest !== null) assert.ok(lasts.get(highest) > tagged && compared.every((cell) => lasts.get(cell) <= lasts.get(highest)), `${decision.id}: the highest goes last, as the tag drops in`);
    assert.equal(outlinesOf(drawnAt(beat.start + beat.duration - 1e-6)).length, 0, `${decision.id}: the step ends with no outline`);
    rising(ys, `${decision.id}: the tag`);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], rowY), `${decision.id}: the tag drops into place`);
  });
  assert.deepEqual(beatsOf('decision').map((beat) => comparedOf(trace, beat.index)), [{ cells: [], best: null }, { cells: [0], best: 0 }, { cells: [1], best: 1 }, { cells: [2, 7], best: 2 }, { cells: [3, 8], best: 3 }],
    'r4 and r5 are compared with r1 and r3 (r2 was dropped), and the highest is r1');
});

test('in the practice a similarity or count that changes rolls over: the old one goes up and out, and the new one comes up from below', () => {
  const beat = beatsOf('practice')[0];
  const checks = [
    [(item) => item.align === 'center' && within(item.x, centerOf(trace.pairs[0])[0]), f2(trace.pairs[0].jaccard), f2(trace.practice.pairs[0].jaccard), centerOf(trace.pairs[0])[1], 'the similarity of r1 and r2'],
    [(item) => within(item.x, LX), `r1  ${trace.records[0].words} words, ${trace.records[0].shingles} shingles`, `r1  ${trace.records[0].words} words, ${trace.practice.records[0].shingles} shingles`, LY, 'the count of r1'],
  ];
  for (const [where, before, after, rest, what] of checks) {
    const old = [];
    const fresh = [];
    for (const t of moments(beat)) {
      for (const item of visible(drawnAt(t)).filter(where)) {
        if (item.text === before) old.push(item);
        if (item.text === after) fresh.push(item);
      }
    }
    rising(old.map((item) => -item.y), `${what}: the old one going up`);
    rising(old.map((item) => -item.alpha), `${what}: the old one going out`);
    assert.ok(distinct(old.map((item) => item.y)) >= 5 && within(old[0].y, rest), `${what}: the old one is seen going up from its place`);
    rising(fresh.map((item) => -item.y), `${what}: the new one coming up`);
    rising(fresh.map((item) => item.alpha), `${what}: the new one coming in`);
    assert.ok(distinct(fresh.map((item) => item.y)) >= 5 && fresh[0].y > rest && within(fresh[fresh.length - 1].y, rest) && fresh[fresh.length - 1].alpha === 1, `${what}: the new one is seen coming up into its place`);
  }
  assert.deepEqual([f2(trace.pairs[0].jaccard), f2(trace.practice.pairs[0].jaccard), trace.records[0].shingles, trace.practice.records[0].shingles], ['0.62', '0.79', 13, 79]);
});

test('in the practice a tag that reads the same in both runs holds still, and a dropped tag whose similarity changes rolls over', () => {
  const beat = beatsOf('practice')[0];
  const seen = trace.records.map(() => []);
  for (const t of moments(beat)) {
    const texts = visible(drawnAt(t)).filter((item) => item.align === 'right' && within(item.x, LX + 418));   // the tags, not the matrix's row names
    trace.records.forEach((record, index) => seen[index].push(...texts.filter((item) => within(item.y, LY + index * ROW_H, 17)).map((item) => `${item.text}@${item.y.toFixed(2)}@${item.alpha.toFixed(2)}`)));
  }
  trace.decisions.forEach((decision, index) => {
    const after = trace.practice.decisions[index];
    if (decision.action === 'kept') {
      assert.equal(after.action, 'kept');
      assert.deepEqual([...new Set(seen[index])], [`kept@${(LY + index * ROW_H).toFixed(2)}@1.00`], `${decision.id}: the kept tag holds still`);
    } else {
      assert.ok(new Set(seen[index]).size >= 10, `${decision.id}: the dropped tag rolls over`);
      assert.ok(seen[index].some((item) => item.startsWith(`dropped: ${f2(decision.score)} of r1@`)) && seen[index].some((item) => item.startsWith(`dropped: ${f2(after.score)} of r1@`)), `${decision.id}: from ${f2(decision.score)} to ${f2(after.score)}`);
    }
  });
});

// ------------------------------------------------------------------ further inputs
// After each rest the figure plays two further sets of five support answers, each traced by the Python solution in
// alternate-traces.json. Each must replay its stored trace; its captions must state its own records, settings and
// decisions; its records, marks, bars, divisions, similarities, outlines and tags must move as the lesson's do, at its
// own rows and cells; and every text must stay on the canvas and apart from the others.
const alternateTraces = read('../scenarios/near-duplicates-by-shingle-jaccard/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/near-duplicates-by-shingle-jaccard/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own) };
});
const lessonRun = { label: 'the lesson', data, trace, timeline };
// As drawnAt, for any input: the boxes fall back to rect, which the recorder measures.
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'roundRect' ? undefined : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  drawScene(ctx, sceneAt(run.timeline, run.trace, seconds), run.trace);
  return out;
};
const beatsIn = (run, kind) => run.timeline.beats.filter((beat) => beat.kind === kind);
const tagOf = (decision) => (decision.action === 'kept' ? 'kept' : `dropped: ${f2(decision.score)} of ${decision.match}`);
const shownOf = (text) => (text.length > 58 ? `${text.slice(0, 57)}…` : text);
const FURTHER = [
  [
    "5 support answers. r2 is r1 with one word changed, r3 is r1 with \"First\" in front, r5 is a fragment of r1, and r4 is unrelated. Word shingles: every run of 3 consecutive words after lowercasing and stripping punctuation; r1 has 15.",
    "What shipped: exact-match deduplication after normalization. No two texts are identical, so all 5 survived and the model saw the same answer three times.",
    "r1 and r2: 15 and 15 shingles, 12 shared, 18 in the union: 12 / 18 = 0.67, at or above 0.60: near-duplicates.",
    "r1 and r3: 15 and 16 shingles, 15 shared, 16 in the union: 15 / 16 = 0.94, at or above 0.60: near-duplicates.",
    "r1 and r4: 15 and 14 shingles, 0 shared, 29 in the union: 0 / 29 = 0.00, below 0.60.",
    "r1 and r5: 15 and 4 shingles, 4 shared, 15 in the union: 4 / 15 = 0.27, below 0.60.",
    "r2 and r3: 15 and 16 shingles, 12 shared, 19 in the union: 12 / 19 = 0.63, at or above 0.60: near-duplicates.",
    "r2 and r4: 15 and 14 shingles, 0 shared, 29 in the union: 0 / 29 = 0.00, below 0.60.",
    "r2 and r5: 15 and 4 shingles, 3 shared, 16 in the union: 3 / 16 = 0.19, below 0.60.",
    "r3 and r4: 16 and 14 shingles, 0 shared, 30 in the union: 0 / 30 = 0.00, below 0.60.",
    "r3 and r5: 16 and 4 shingles, 4 shared, 16 in the union: 4 / 16 = 0.25, below 0.60.",
    "r4 and r5: 14 and 4 shingles, 0 shared, 18 in the union: 0 / 18 = 0.00, below 0.60.",
    "r1: nothing kept yet, so it is kept.",
    "r2: its best match among the kept records is r1 at 0.67, at or above 0.60: dropped as a near-duplicate of r1.",
    "r3: its best match among the kept records is r1 at 0.94, at or above 0.60: dropped as a near-duplicate of r1.",
    "r4: its best match among the kept records scores 0.00, below 0.60: kept.",
    "r5: its best match among the kept records scores 0.27, below 0.60: kept.",
    "Kept 3 of 5: r1, r4, r5. Exact matching had kept all 5; the two near-copies of r1, r2 and r3, are gone from the training set, and the fragment r5 stays because it shares too little of the union.",
    "Practice variation: shingles of 5 characters over the normalized text instead of 3 words, the same Jaccard and the same walk.",
    "With character shingles r1 has 88 shingles instead of 15, and r1 versus r2 rises from 0.67 to 0.80: the changed word sits in 3 of r1's 15 word shingles but in only 10 of its 88 character shingles. The same 3 records are kept."],
  [
    "5 support answers. r2 is r1 with one word changed, r4 is r1 with \"Now\" in front, r3 is a fragment of r1, and r5 is unrelated. Word shingles: every run of 4 consecutive words after lowercasing and stripping punctuation; r1 has 17.",
    "What shipped: exact-match deduplication after normalization. No two texts are identical, so all 5 survived and the model saw the same answer four times.",
    "r1 and r2: 17 and 17 shingles, 13 shared, 21 in the union: 13 / 21 = 0.62, at or above 0.50: near-duplicates.",
    "r1 and r3: 17 and 12 shingles, 12 shared, 17 in the union: 12 / 17 = 0.71, at or above 0.50: near-duplicates.",
    "r1 and r4: 17 and 18 shingles, 17 shared, 18 in the union: 17 / 18 = 0.94, at or above 0.50: near-duplicates.",
    "r1 and r5: 17 and 8 shingles, 0 shared, 25 in the union: 0 / 25 = 0.00, below 0.50.",
    "r2 and r3: 17 and 12 shingles, 12 shared, 17 in the union: 12 / 17 = 0.71, at or above 0.50: near-duplicates.",
    "r2 and r4: 17 and 18 shingles, 13 shared, 22 in the union: 13 / 22 = 0.59, at or above 0.50: near-duplicates.",
    "r2 and r5: 17 and 8 shingles, 0 shared, 25 in the union: 0 / 25 = 0.00, below 0.50.",
    "r3 and r4: 12 and 18 shingles, 12 shared, 18 in the union: 12 / 18 = 0.67, at or above 0.50: near-duplicates.",
    "r3 and r5: 12 and 8 shingles, 0 shared, 20 in the union: 0 / 20 = 0.00, below 0.50.",
    "r4 and r5: 18 and 8 shingles, 0 shared, 26 in the union: 0 / 26 = 0.00, below 0.50.",
    "r1: nothing kept yet, so it is kept.",
    "r2: its best match among the kept records is r1 at 0.62, at or above 0.50: dropped as a near-duplicate of r1.",
    "r3: its best match among the kept records is r1 at 0.71, at or above 0.50: dropped as a near-duplicate of r1.",
    "r4: its best match among the kept records is r1 at 0.94, at or above 0.50: dropped as a near-duplicate of r1.",
    "r5: its best match among the kept records scores 0.00, below 0.50: kept.",
    "Kept 2 of 5: r1, r5. Exact matching had kept all 5; the three near-copies of r1, r2, r3 and r4, are gone from the training set, the fragment r3 among them because it holds 12 of r1's 17 shingles.",
    "Practice variation: shingles of 5 characters over the normalized text instead of 4 words, the same Jaccard and the same walk.",
    "With character shingles r1 has 91 shingles instead of 17, and r1 versus r2 rises from 0.62 to 0.86: the changed word sits in 4 of r1's 17 word shingles but in only 7 of its 91 character shingles. The same 2 records are kept."],
];

test('the further inputs replay what the Python solution does, and their captions state their own records, settings and decisions', () => {
  assert.equal(alternates.length, 2);
  assert.deepEqual(kindsOf(trace).map((item) => item.text), ['r2 is r1 with one word changed', 'r3 is unrelated', 'r4 is r1 with "Please" in front', 'r5 is a fragment of r1'], 'the lesson\'s own story, as the figure finds it');
  // The captions that now follow the input read, on the lesson's own records, word for word as they were published.
  assert.deepEqual([timeline.beats[0].caption, timeline.beats[0].captionLate, beatsOf('outro')[0].caption], [
    "5 support answers. r2 is r1 with one word changed, r4 is r1 with \"Please\" in front, r5 is a fragment of r1, and r3 is unrelated. Word shingles: every run of 3 consecutive words after lowercasing and stripping punctuation; r1 has 13.",
    "What shipped: exact-match deduplication after normalization. No two texts are identical, so all 5 survived and the model saw the same answer three times.",
    "Kept 3 of 5: r1, r3, r5. Exact matching had kept all 5; the two near-copies of r1, r2 and r4, are gone from the training set, and the fragment r5 stays because it shares too little of the union.",
  ]);
  alternates.forEach((run, index) => {
    assert.deepEqual(run.trace, run.stored, `${run.label} replays its stored trace`);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.kind), kinds, `${run.label} plays the lesson's steps`);
    assert.deepEqual(run.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean)), FURTHER[index]);
    assert.deepEqual(run.trace.records.map((record) => record.id), ['r1', 'r2', 'r3', 'r4', 'r5'], 'the matrix places a cell by the numbers of the ids');
    assert.deepEqual(run.trace.decisions, nearDuplicates(run.data.records, wordShingles, run.data.size, run.data.threshold), `${run.label}: the walk over its own records`);
    assert.notDeepEqual(run.data.records, data.records);
  });
  assert.deepEqual(alternates.map((run) => kindsOf(run.trace).map((item) => item.kind)), [[0, 1, 3, 2], [0, 2, 1, 3]], 'each set has its records in an order of its own');
  assert.deepEqual(alternates.map((run) => [run.trace.size, run.trace.threshold, run.trace.kept]), [[3, 0.6, 3], [4, 0.5, 2]], 'a threshold, then a shingle size and a kept count, other than the lesson\'s');
  assert.deepEqual(alternates.map((run) => run.trace.decisions.map((d) => d.action)), [['kept', 'dropped', 'dropped', 'kept', 'kept'], ['kept', 'dropped', 'dropped', 'dropped', 'kept']]);
});

test('each further input: its records drop in one after another at the start, and its finished picture lists each with its own counts, tag and text', () => {
  for (const run of alternates) {
    const heights = run.trace.records.map(() => []);
    const firsts = run.trace.records.map(() => Infinity);
    for (const t of moments(beatsIn(run, 'intro')[0])) {
      const texts = visible(drawnFor(run, t));
      run.trace.records.forEach((record, index) => {
        const item = texts.find((candidate) => candidate.text.startsWith(`${record.id}  `) && within(candidate.x, LX));
        if (item) { heights[index].push(item.y); firsts[index] = Math.min(firsts[index], t); }
      });
    }
    heights.forEach((seen, index) => {
      rising(seen, `${run.label}: record ${index + 1}`);
      assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], LY + index * ROW_H), `${run.label}: record ${index + 1} is seen dropping into place`);
      if (index) assert.ok(firsts[index] > firsts[index - 1], `${run.label}: record ${index + 1} comes after record ${index}`);
    });
    const texts = visible(drawnFor(run, run.timeline.duration)).map((item) => item.text);
    run.trace.records.forEach((record, index) => {
      assert.ok(texts.includes(`${record.id}  ${record.words} words, ${run.trace.practice.records[index].shingles} shingles`), `${run.label}: ${record.id}'s counts`);
      assert.ok(texts.includes(shownOf(record.text)), `${run.label}: ${record.id}'s text`);
      assert.ok(texts.includes(tagOf(run.trace.practice.decisions[index])), `${run.label}: ${record.id}'s tag`);
    });
    assert.notEqual(shownOf(run.trace.records[0].text), shownOf(run.trace.records[1].text), `${run.label}: the changed word shows before the text is cut`);
  }
});

test('each further input: in each pair beat the marks of the two rows, and the outline of the cell, slide over from the pair before', () => {
  for (const run of alternates) {
    beatsIn(run, 'pair').forEach((beat) => {
      const pair = run.trace.pairs[beat.index];
      const before = run.trace.pairs[beat.index - 1] || pair;
      const rows = [[], []];
      const xs = [];
      const ys = [];
      for (const t of moments(beat, 0, 0.34)) {
        const drawn = drawnFor(run, t);
        const marks = drawn.paths.filter((item) => item.kind === 'fill' && item.color === COLOR.panel && within(item.box[0], LX - 8)).map((item) => (item.box[1] + 14 - LY) / ROW_H).sort((one, other) => one - other);
        assert.equal(marks.length, 2, `${run.label}: two rows are marked at ${t}`);
        marks.forEach((row, k) => rows[k].push(row));
        const outline = outlineOf(drawn);
        assert.equal(outline.length, 1, `${run.label}: one cell is outlined at ${t}`);
        xs.push(outline[0].box[0] - 2);
        ys.push(outline[0].box[1] - 2);
      }
      const what = `${run.label}, pair ${beat.index + 1} (${pair.a}, ${pair.b})`;
      travels(rows[0], rowOf(before.a), rowOf(pair.a), `${what}: the mark of ${pair.a}`);
      travels(rows[1], rowOf(before.b), rowOf(pair.b), `${what}: the mark of ${pair.b}`);
      travels(xs, cellAt(before)[0], cellAt(pair)[0], `${what}: the outline`);
      travels(ys, cellAt(before)[1], cellAt(pair)[1], `${what}: the outline`);
      if (before !== pair) assert.ok(distinct([...rows[0], ...rows[1], ...xs, ...ys]) >= 6, `${what}: the marks are seen moving`);
    });
  }
});

test('each further input: in each pair beat its three bars grow one after another, the division drops in under them, and then the similarity travels from it into its cell, red when it reaches the threshold', () => {
  for (const run of alternates) {
    const centers = run.trace.pairs.map(centerOf);
    beatsIn(run, 'pair').forEach((beat) => {
      const pair = run.trace.pairs[beat.index];
      const what = `${run.label}, pair ${beat.index + 1} (${pair.a}, ${pair.b})`;
      const counts = [run.trace.records[rowOf(pair.a)].shingles, run.trace.records[rowOf(pair.b)].shingles, pair.shared];
      const scale = (PW - 24) / pair.union;
      const sum = `${pair.shared} / ${pair.union} = `;
      const value = f2(pair.jaccard);
      const from = [PX + 12 + (sum.length + 2) * 6.6, PY + 138];
      const to = centerOf(pair);
      const widths = [[], [], []];
      const starts = [Infinity, Infinity, Infinity];
      const divisions = [];
      let divided = Infinity;
      const shares = [];
      let flying = -Infinity;
      let landed = Infinity;
      for (const t of moments(beat)) {
        const drawn = drawnFor(run, t);
        [PY + 46, PY + 76, PY + 106].forEach((y, k) => {
          const bar = drawn.rects.find((item) => within(item.x, PX + 12) && within(item.y, y) && item.h === 10);
          if (bar) { widths[k].push(bar.w); starts[k] = Math.min(starts[k], t); }
        });
        const texts = visible(drawn);
        const division = texts.find((item) => item.text === `${sum}${value}`);
        if (division) { divisions.push(division.y); divided = Math.min(divided, t); }
        for (const copy of texts.filter((item) => item.text === value && item.align === 'center')) {
          if (within(copy.x, to[0]) && within(copy.y, to[1])) {
            landed = Math.min(landed, t);
            assert.equal(copy.color, pair.flagged ? COLOR.red : '#e9edf6', `${what}: the landed similarity is red only at or above the threshold`);
            continue;
          }
          if (centers.some(([x, y]) => within(copy.x, x) && within(copy.y, y))) continue;     // the same value in a cell scored before
          const share = (copy.x - from[0]) / (to[0] - from[0]);
          assert.ok(within(copy.y, from[1] + (to[1] - from[1]) * share, 1e-6), `${what}: the similarity travels in a straight line`);
          shares.push(share);
          flying = Math.max(flying, t);
        }
      }
      widths.forEach((seen, k) => {
        if (!counts[k]) return assert.ok(seen.every((width) => width === 0), `${what}: nothing shared, no bar`);
        rising(seen, `${what}: bar ${k + 1}`);
        assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], counts[k] * scale, 1e-6), `${what}: bar ${k + 1} is seen growing to its count`);
      });
      assert.ok(starts[0] < starts[1] && starts[1] < starts[2] && divided > starts[2], `${what}: the bars one after another, and then the division`);
      rising(divisions, `${what}: the division`);
      assert.ok(distinct(divisions) >= 5 && within(divisions[divisions.length - 1], PY + 138), `${what}: the division drops into place`);
      rising(shares, `${what}: the similarity`);
      assert.ok(distinct(shares) >= 5 && shares[shares.length - 1] > 0.95 && shares[0] < 0.1, `${what}: the similarity is seen travelling from the division to its cell`);
      assert.ok(flying > divided && landed > flying, `${what}: it leaves once the division is written, and the cell shows it only when it lands`);
      assert.equal(pair.flagged, pair.jaccard >= run.trace.threshold);
    });
  }
});

test('each further input: in each decision beat an outline grows on each cell its walk compares, in the order the records were kept; the lower ones shrink away from the highest, and the tag drops in as the last one goes', () => {
  for (const run of alternates) {
    const outlinesOf = (drawn) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.ink)
      .map((item) => ({ cell: run.trace.pairs.findIndex((pair) => within(centerOf(pair)[0], (item.box[0] + item.box[2]) / 2, 1e-6) && within(centerOf(pair)[1] - 5, (item.box[1] + item.box[3]) / 2, 1e-6)), side: item.box[2] - item.box[0] }));
    beatsIn(run, 'decision').forEach((beat) => {
      const decision = run.trace.decisions[beat.index];
      const { cells: compared, best: highest } = comparedOf(run.trace, beat.index);
      const kept = run.trace.decisions.slice(0, beat.index).filter((each) => each.action === 'kept').map((each) => each.id);
      assert.deepEqual(compared.map((cell) => run.trace.pairs[cell].a), kept, `${run.label}, ${decision.id}: one cell for each record kept so far`);
      if (decision.action === 'dropped') assert.equal(run.trace.pairs[highest].a, decision.match, `${run.label}, ${decision.id}: the highest is the record it traces to`);
      const sides = new Map(compared.map((cell) => [cell, []]));
      const firsts = new Map();
      const lasts = new Map();
      const rowY = LY + beat.index * ROW_H;
      const ys = [];
      let tagged = Infinity;
      for (const t of moments(beat)) {
        const drawn = drawnFor(run, t);
        for (const { cell, side } of outlinesOf(drawn)) {
          assert.ok(sides.has(cell), `${run.label}, ${decision.id}: an outline only on a cell the walk compares (seen on pair ${cell} at ${t})`);
          sides.get(cell).push(side);
          if (!firsts.has(cell)) firsts.set(cell, t);
          lasts.set(cell, t);
        }
        const tag = visible(drawn).find((item) => item.text === tagOf(decision) && within(item.x, LX + 418) && item.y <= rowY + 1e-9 && item.y >= rowY - DROP - 1e-9);
        if (tag) { ys.push(tag.y); tagged = Math.min(tagged, t); }
      }
      compared.forEach((cell, k) => {
        const seen = sides.get(cell);
        const top = seen.indexOf(Math.max(...seen));
        rising(seen.slice(0, top + 1), `${run.label}, ${decision.id}: the outline on pair ${cell} growing`);
        rising(seen.slice(top).map((side) => -side), `${run.label}, ${decision.id}: the outline on pair ${cell} shrinking`);
        assert.ok(within(seen[top], CELL - 4, 1e-6) && distinct(seen) >= 5, `${run.label}, ${decision.id}: the outline on pair ${cell} is seen growing to the cell and going`);
        if (k) assert.ok(firsts.get(cell) > firsts.get(compared[k - 1]), `${run.label}, ${decision.id}: in the order the records were kept`);
        if (cell !== highest) assert.ok(lasts.get(cell) < tagged, `${run.label}, ${decision.id}: a lower outline is gone before the tag comes`);
      });
      if (highest !== null) assert.ok(lasts.get(highest) > tagged && compared.every((cell) => lasts.get(cell) <= lasts.get(highest)), `${run.label}, ${decision.id}: the highest goes last, as the tag drops in`);
      assert.equal(outlinesOf(drawnFor(run, beat.start + beat.duration - 1e-6)).length, 0, `${run.label}, ${decision.id}: the step ends with no outline`);
      rising(ys, `${run.label}, ${decision.id}: the tag`);
      assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], rowY), `${run.label}, ${decision.id}: the tag drops into place`);
    });
  }
  assert.deepEqual(alternates.map((run) => beatsIn(run, 'decision').map((beat) => comparedOf(run.trace, beat.index))), [
    [{ cells: [], best: null }, { cells: [0], best: 0 }, { cells: [1], best: 1 }, { cells: [2], best: 2 }, { cells: [3, 9], best: 3 }],
    [{ cells: [], best: null }, { cells: [0], best: 0 }, { cells: [1], best: 1 }, { cells: [2], best: 2 }, { cells: [3], best: 3 }],
  ], 'in input 2 r4 is compared with r1 alone (r2 and r3 were dropped) and r5 with r1 and r4; in input 3 each record with r1 alone, every one between them dropped');
});

// In the practice a text that changes rolls over (the old one goes up and out, the new one comes up from below), and
// one that reads the same in both runs holds still at its place.
const switchesAt = (run, where, before, after, rest, what) => {
  const beat = beatsIn(run, 'practice')[0];
  const old = [];
  const fresh = [];
  const seen = new Set();
  for (const t of moments(beat)) {
    for (const item of visible(drawnFor(run, t)).filter(where)) {
      seen.add(`${item.text}@${item.y.toFixed(2)}@${item.alpha.toFixed(2)}`);
      if (item.text === before) old.push(item);
      if (item.text === after) fresh.push(item);
    }
  }
  if (before === after) return assert.deepEqual([...seen], [`${before}@${rest.toFixed(2)}@1.00`], `${what}: reads ${before} in both runs and holds still`);
  rising(old.map((item) => -item.y), `${what}: the old one going up`);
  rising(old.map((item) => -item.alpha), `${what}: the old one going out`);
  assert.ok(distinct(old.map((item) => item.y)) >= 5 && within(old[0].y, rest), `${what}: the old one is seen going up from its place`);
  rising(fresh.map((item) => -item.y), `${what}: the new one coming up`);
  rising(fresh.map((item) => item.alpha), `${what}: the new one coming in`);
  assert.ok(distinct(fresh.map((item) => item.y)) >= 5 && fresh[0].y > rest && within(fresh[fresh.length - 1].y, rest) && fresh[fresh.length - 1].alpha === 1, `${what}: the new one is seen coming up into its place`);
};

test('each further input: in the practice every similarity, count and tag that changes rolls over, and every one that reads the same holds still', () => {
  const held = [];
  for (const run of alternates) {
    run.trace.pairs.forEach((pair, index) => {
      const [x, y] = centerOf(pair);
      const before = f2(pair.jaccard);
      const after = f2(run.trace.practice.pairs[index].jaccard);
      switchesAt(run, (item) => item.align === 'center' && within(item.x, x) && Math.abs(item.y - y) <= 17, before, after, y, `${run.label}: the similarity of ${pair.a} and ${pair.b}`);
      if (before === after) held.push(`${run.label}: ${pair.a} ${pair.b} ${before}`);
    });
    run.trace.records.forEach((record, index) => {
      const rest = LY + index * ROW_H;
      switchesAt(run, (item) => within(item.x, LX) && item.text.startsWith(`${record.id}  `), `${record.id}  ${record.words} words, ${record.shingles} shingles`,
        `${record.id}  ${record.words} words, ${run.trace.practice.records[index].shingles} shingles`, rest, `${run.label}: the count of ${record.id}`);
      const before = tagOf(run.trace.decisions[index]);
      const after = tagOf(run.trace.practice.decisions[index]);
      assert.equal(run.trace.practice.decisions[index].action, run.trace.decisions[index].action, `${run.label}: ${record.id} is kept or dropped in both runs`);
      switchesAt(run, (item) => item.align === 'right' && within(item.x, LX + 418) && within(item.y, rest, 17), before, after, rest, `${run.label}: the tag of ${record.id}`);
      if (before === after && before !== 'kept') held.push(`${run.label}: ${record.id} ${before}`);
    });
  }
  assert.deepEqual(held, ['input 2: r1 r3 0.94', 'input 2: r3 dropped: 0.94 of r1'], 'only r1 and r3 of input 2 read the same in both runs: 15 / 16 and 88 / 94 are both 0.94');
});

const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);      // the tags are 10.5px
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// A whole input by the site's rule: a text past an edge counts at once, and an overlap once it adds up to a second and a
// half of tenths or is there on a frame a reader rests on (the start of a step, the finished picture), since a text
// that glides across another is motion and not a defect.
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];
// A tag ends at the right of its record's row, and the matrix's row names end just past it: a dropped tag level with
// one reads as a list of ids ("of r1 r3"). The lesson's dropped tags sit just above the band of a row name; its r5
// keeps a short green "kept" level with r3, which reads as no id.
const LESSON_LEVEL = '"kept" is 2.8 px from "r3"';
const NAME_X = cellAt({ a: 'r1', b: 'r2' })[0] - 8;
const besideRowNames = (drawn) => {
  const tags = drawn.texts.filter((item) => item.alpha > 0 && item.align === 'right' && within(item.x, LX + 418)).map((item) => [item, boxOf(item)]);
  const names = drawn.texts.filter((item) => item.alpha > 0 && item.align === 'right' && within(item.x, NAME_X)).map((item) => [item, boxOf(item)]);
  return tags.flatMap(([tag, a]) => names.filter(([, b]) => Math.min(a[3], b[3]) > Math.max(a[1], b[1]) && b[0] - a[2] < 8)
    .map(([name, b]) => `"${tag.text}" is ${(b[0] - a[2]).toFixed(1)} px from "${name.text}"`));
};

test('the layout detectors, pointed at the lesson\'s own frames, find nothing lasting, nothing touching at rest and no dropped tag level with a row name, and do see a similarity glide out of its division and a drafted dropped tag beside a row name', () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `the lesson at rest at ${t.toFixed(2)} s`);
  for (const t of restingOf(lessonRun)) assert.ok(besideRowNames(drawnFor(lessonRun, t)).every((found) => found === LESSON_LEVEL), `the lesson at rest at ${t.toFixed(2)} s`);
  assert.deepEqual(besideRowNames(drawnFor(lessonRun, timeline.duration)), [LESSON_LEVEL], 'the lesson\'s r5 is kept, its tag level with r3');
  // The positive control for the tags: the cache answers in the order first drafted, the unrelated one third, end with
  // r5 dropped, and its tag level with the matrix's r3.
  const source = alternates[1].data;
  const drafted = { ...source, records: [0, 1, 4, 2, 3].map((k, row) => ({ ...source.records[k], id: `r${row + 1}` })) };
  const draftTrace = buildTrace(drafted);
  const draft = { label: 'the draft', data: drafted, trace: draftTrace, timeline: buildTimeline(draftTrace) };
  assert.deepEqual(besideRowNames(drawnFor(draft, draft.timeline.duration)), ['"dropped: 0.97 of r1" is 2.8 px from "r3"']);
  // The positive control: as the first similarity sets off, the copy that flies leaves its division under it.
  const crossing = moments(beatsOf('pair')[0]).find((t) => crowdedIn(drawnFor(lessonRun, t)).length);
  assert.ok(crossing !== undefined, 'the site\'s rule sees the glide');
  assert.deepEqual(crowdedIn(drawnFor(lessonRun, crossing)), ['"10 / 16 = 0.62" overlaps "0.62"']);
  assert.ok(strictIn(drawnFor(lessonRun, crossing)).includes('"10 / 16 = 0.62" meets "0.62"'));
});

test('each further input: every text stays on the canvas and apart from the others, by the site\'s rule in motion and strictly at rest, and no dropped tag at rest is level with a row name of the matrix', () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], run.label);
    for (const t of restingOf(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(strictIn(drawn), [], `${run.label} at rest at ${t.toFixed(2)} s`);
      assert.ok(besideRowNames(drawn).every((found) => found === LESSON_LEVEL), `${run.label} at rest at ${t.toFixed(2)} s: a dropped tag level with a row name`);
    }
    assert.deepEqual(besideRowNames(drawnFor(run, run.timeline.duration)), [LESSON_LEVEL], `${run.label}: r5 is kept, as in the lesson`);
  }
});
