// The lesson animation must replay the real shingle comparison: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, comparedOf, wordsOf, wordShingles, charShingles, jaccard, nearDuplicates, W, H } from '../scenarios/near-duplicates-by-shingle-jaccard/visuals/shingleModel.js';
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
