// The lesson animation must replay the real majority vote: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, normalize, tally, decide, filterSamples, tierOf, W, H } from '../scenarios/majority-vote-filter-teacher-samples/visuals/votesModel.js';
import { DROP, CLOSE_IN, FLY, TOKEN, TAKEOFF, FEED_AT, FEED_EACH, COLOR, ROW0, ROW_H, CHIP_W, TALLY_W, TAG_X, BAR_X, rowY, chipX, barY, THRESHOLD, tagOf, tagXOf } from '../scenarios/majority-vote-filter-teacher-samples/visuals/votesModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/majority-vote-filter-teacher-samples/python/fixtures/samples.json');
const expected = read('../scenarios/majority-vote-filter-teacher-samples/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.prompts.map((p) => p.action), ['kept', 'kept', 'dropped', 'kept', 'kept']);
  assert.deepEqual(trace.prompts[4].counts, [['billing', 3], ['outage', 1], ['access', 1]]);
  assert.equal(trace.shipped.wrong, 2);
  assert.deepEqual(trace.practice.counts, { gold: 1, silver: 3, dropped: 1 });
  assert.equal(normalize('  Billing '), 'billing');
  assert.deepEqual(tally(['a', 'b', 'b', 'c', 'a']), [['a', 2], ['b', 2], ['c', 1]]);
  assert.equal(decide({ id: 'x', votes: ['a', 'a', 'a', 'b', 'c'] }, 0.6).action, 'kept');
  assert.equal(decide({ id: 'x', votes: ['a', 'a', 'b', 'c', 'd'] }, 0.6).reason, 'agreement 0.40 below 0.60');
  assert.throws(() => decide({ id: 'p9', votes: [] }, 0.6), /no samples/);
  assert.throws(() => filterSamples(data.samples, 0.5), /threshold/);
  assert.equal(tierOf(1.0, 1.0), 'gold');
  assert.equal(tierOf(0.6, 0.6), 'silver');
});

test('the timeline is a reading pace and complete: no beat under a second, under half a minute in all', () => {
  assert.ok(timeline.duration >= 22 && timeline.duration <= 40, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'prompt')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat per prompt');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'prompt').length, 5);
  assert.deepEqual(kinds.filter((kind) => kind !== 'prompt'), ['intro', 'summary', 'shipped', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured tallies, decisions, and tiers, and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['The threshold: 3 of 5 (0.60) must agree', "p3's samples never settled, and p5's first sample, outage, was a minority answer: 2 of 5 labels wrong or unsettled",
    'p1: billing 5: agreement 1.00, unanimous. Kept as billing', 'p2: access 3, outage 2: agreement 0.60, at the threshold. Kept as access',
    'p3: access 2, billing 2, outage 1: a tie at 2, the teacher could not settle it. Dropped', 'p4: outage 4, billing 1: agreement 0.80. Kept as outage',
    'p5: "Billing" and "billing " normalize to billing, so billing 3, outage 1, access 1: agreement 0.60', 'Without normalization every spelling would count once',
    'Kept 4 of 5', 'p3 got access for a prompt the teacher could not settle; p5 got outage, a minority answer', 'gold 1 (p1 at 1.00), silver 3 (p2, p4, p5), dropped 1 (p3)']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, timeline.duration);
  assert.equal(end.keptSoFar, 4);
  assert.equal(end.decidedSoFar, 5);
  assert.equal(end.practiceAlpha, 1);
  assert.deepEqual(end.rows.map((row) => row.tier), ['gold', 'silver', 'dropped', 'silver', 'silver']);
  assert.equal(end.finished, true);
});

test('each prompt beat normalizes, feeds the chips in order, and ends on its decision', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'prompt')) {
    const scene = sceneAt(timeline, trace, beat.start + beat.duration - 0.01);
    const row = scene.rows[beat.index];
    assert.equal(row.fed, 5, `${row.id} all chips counted`);
    assert.equal(row.decided, 1);
    assert.deepEqual(row.counts.map((c) => [c.answer, c.count]), expected.prompts[beat.index].counts);
    assert.equal(scene.decidedSoFar, beat.index + 1);
    const early = sceneAt(timeline, trace, beat.start + 0.3);
    assert.ok(early.rows[beat.index].normalized > 0, 'normalizing has begun');
    assert.equal(early.rows[beat.index].fed, 0, 'nothing counted yet');
    assert.equal(early.rows[beat.index].decided, 0);
    const middle = sceneAt(timeline, trace, beat.start + 0.6 + 0.24 * 2.5);
    assert.equal(middle.rows[beat.index].fed, 2, 'two chips counted part way through the feed');
    for (const c of middle.rows[beat.index].counts) assert.ok(c.count <= c.total);
  }
  const shipped = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'shipped').start + 1.5);
  assert.equal(shipped.shippedAlpha, 1);
  assert.deepEqual(shipped.rows.filter((row) => row.shipped.status !== 'same').map((row) => row.id), ['p3', 'p5']);
});

test('every sampled moment is consistent: decided rows only accumulate, tallies never exceed their totals, captions present', () => {
  let decided = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.decidedSoFar >= decided, `decisions vanished at ${t}`);
    decided = scene.decidedSoFar;
    assert.ok(scene.keptSoFar <= scene.decidedSoFar);
    assert.equal(scene.rows.length, 5);
    for (const row of scene.rows) {
      assert.ok(row.fed >= 0 && row.fed <= 5 && row.normalized >= 0 && row.normalized <= 1 && row.decided >= 0 && row.decided <= 1);
      for (const c of row.counts) assert.ok(c.count <= c.total, `${row.id} ${c.answer} over its total at ${t}`);
    }
    for (const alpha of [scene.shippedAlpha, scene.practiceAlpha]) assert.ok(alpha >= 0 && alpha <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 4, 5.5, 7, 9, 11.5, 13, 15, 16.5, 18.5, 20, 22, 23.5, 25, 27, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, t), trace);
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder takes a rounded rectangle as the rectangle it rounds, so the chips, tokens, highlight and rings are seen.
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(timeline, trace, seconds), trace);
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const promptBeats = timeline.beats.filter((beat) => beat.kind === 'prompt');
const unit = TALLY_W / trace.prompts[0].votes.length;
const width = (box) => box[2] - box[0];
const resting = drawnAt(timeline.duration);
const dropsIn = (match, beat, what, rest) => {
  const ys = [];
  for (const t of momentsIn(beat)) {
    const item = drawnAt(t).texts.find((each) => match(each) && each.alpha > 0);
    if (item) ys.push(item.y);
  }
  rising(ys, what);
  assert.ok(distinct(ys) >= 5 && near(ys[0], rest - DROP, 0.5) && near(ys[ys.length - 1], rest), `${what} drops ${DROP} px into place`);
};

test('the rows drop in one after another', () => {
  const firsts = trace.prompts.map((prompt, index) => {
    let first = null;
    const ys = [];
    for (const t of momentsIn(beatOf('intro'))) {
      const id = drawnAt(t).texts.find((item) => item.text === prompt.id && item.x === 32 && item.alpha > 0);
      if (id) { ys.push(id.y); first ??= t; }
    }
    rising(ys, prompt.id);
    assert.ok(distinct(ys) >= 5 && near(ys[0], rowY(index) + 4 - DROP, 0.5) && near(ys[ys.length - 1], rowY(index) + 4), `${prompt.id} is seen dropping in`);
    return first;
  });
  rising(firsts, 'the rows come in order');
  assert.equal(new Set(firsts).size, trace.prompts.length);
});

test('the highlight slides from row to row as each prompt beat begins', () => {
  promptBeats.forEach((beat) => {
    const rows = [];
    for (const t of momentsIn(beat)) {
      const panel = drawnAt(t).paths.find((item) => item.kind === 'fill' && item.color === COLOR.panel && near(width(item.box), 852));
      rows.push((panel.box[1] + 20 - ROW0) / ROW_H);
    }
    rising(rows, `the highlight of ${trace.prompts[beat.index].id}`);
    const from = beat.index > 0 ? beat.index - 1 : -DROP / ROW_H;
    assert.ok(distinct(rows.map((row) => row * ROW_H)) >= 5 && near(rows[0], from, 0.05) && near(rows[rows.length - 1], beat.index), `the highlight is seen moving onto ${trace.prompts[beat.index].id}`);
  });
});

test('a respelled chip snaps to its normalized spelling inside an amber ring that closes in', () => {
  let seen = 0;
  trace.prompts.forEach((prompt, index) => {
    const beat = promptBeats[index];
    prompt.votes.forEach((vote, i) => {
      if (vote === prompt.normalized[i]) return;
      seen += 1;
      const centre = chipX(i) + CHIP_W / 2;
      const widths = [];
      const old = [];
      const fresh = [];
      for (const t of momentsIn(beat)) {
        const drawn = drawnAt(t);
        const ringed = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near((item.box[0] + item.box[2]) / 2, centre, 1e-6));
        if (ringed) widths.push(width(ringed.box));
        const inRow = (item) => near(item.x, centre) && Math.abs(item.y - rowY(index) - 4) <= DROP + 1e-9 && item.alpha > 0;
        const before = drawn.texts.find((item) => item.text === vote && inRow(item));
        if (before) old.push(before.y);
        const after = drawn.texts.find((item) => item.text === prompt.normalized[i] && inRow(item));
        if (after) fresh.push(after.y);
      }
      rising(widths.map((w) => -w), `the ring on "${vote}"`);
      assert.ok(distinct(widths) >= 5 && widths[0] > CHIP_W + 2 * CLOSE_IN * 0.8 && near(widths[widths.length - 1], CHIP_W), `the ring is seen closing in on "${vote}"`);
      rising(old.map((y) => -y), `"${vote}"`);
      assert.ok(distinct(old) >= 4 && near(old[0], rowY(index) + 4), `"${vote}" is seen rising out`);
      rising(fresh, `"${prompt.normalized[i]}"`);
      assert.ok(distinct(fresh) >= 4 && near(fresh[fresh.length - 1], rowY(index) + 4), `"${prompt.normalized[i]}" is seen dropping in`);
    });
  });
  assert.equal(seen, 2, 'the capitalized billing and the billing with a trailing space');
});

test('each chip sends a token into the tally, landing as it is counted, while the bar of its answer grows a unit to meet it', () => {
  trace.prompts.forEach((prompt, index) => {
    const beat = promptBeats[index];
    const y = rowY(index);
    const ranks = prompt.counts.map(([answer]) => answer);
    const lines = prompt.normalized.map((answer, i) => {
      const slot = prompt.normalized.slice(0, i + 1).filter((vote) => vote === answer).length;
      return { answer, land: FEED_AT + (i + 1) * FEED_EACH, from: [chipX(i) + CHIP_W / 2, y - TAKEOFF], to: [BAR_X + slot * unit, barY(y, ranks.indexOf(answer)) + 4.5], shares: [] };
    });
    const bars = Object.fromEntries(ranks.map((answer) => [answer, []]));
    for (const t of momentsIn(beat)) {
      const local = t - beat.start;
      const drawn = drawnAt(t);
      for (const token of drawn.paths.filter((item) => item.kind === 'fill' && near(width(item.box), TOKEN) && near(item.box[3] - item.box[1], TOKEN))) {
        const centre = [(token.box[0] + token.box[2]) / 2, (token.box[1] + token.box[3]) / 2];
        const match = lines.findIndex((line) => {
          const share = (centre[0] - line.from[0]) / (line.to[0] - line.from[0]);
          return share >= -1e-9 && share <= 1 + 1e-9 && near(centre[1], line.from[1] + (line.to[1] - line.from[1]) * share, 1e-6) && local >= line.land - FLY - 1e-9 && local < line.land + 1e-9 && token.color === COLOR.answer[line.answer];
        });
        assert.ok(match >= 0, `every token keeps to the straight way of its chip, in its answer's colour, while that chip waits to be counted (${prompt.id} at ${local.toFixed(2)})`);
        lines[match].shares.push((centre[0] - lines[match].from[0]) / (lines[match].to[0] - lines[match].from[0]));
      }
      prompt.counts.forEach(([answer], rank) => {
        const fill = drawn.rects.find((item) => item.x === BAR_X && near(item.y, barY(y, rank)) && item.color === COLOR.answer[answer]);
        bars[answer].push(fill ? fill.w : 0);
      });
    }
    lines.forEach((line, i) => {
      assert.ok(line.from[1] + TOKEN / 2 < y - 10, 'each token takes off clear of its chip');
      rising(line.shares, `the token of chip ${i + 1} of ${prompt.id}`);
      assert.ok(distinct(line.shares.map((share) => share * 100)) >= 5 && line.shares[0] < 0.2 && line.shares[line.shares.length - 1] > 0.8, `the token of chip ${i + 1} of ${prompt.id} is seen flying into the tally`);
    });
    for (const [answer, total] of prompt.counts) {
      const widths = bars[answer];
      rising(widths, `the bar of ${answer} in ${prompt.id}`);
      assert.ok(near(widths[widths.length - 1], total * unit, 1e-6), `the bar of ${answer} in ${prompt.id} ends at its count`);
      assert.ok(widths.some((w) => w > 1e-6 && Math.abs(w / unit - Math.round(w / unit)) > 0.1), `the bar of ${answer} in ${prompt.id} is seen growing between whole units`);
    }
  });
});

test('each decision drops in, and the summary rings the kept tags in green and the dropped one in red before they leave', () => {
  const summary = beatOf('summary');
  const firsts = trace.prompts.map((prompt, index) => {
    const row = sceneAt(timeline, trace, timeline.duration).rows[index];
    const text = tagOf(row, false).text;
    dropsIn((item) => item.text === text && item.x === TAG_X, promptBeats[index], `the decision on ${prompt.id}`, rowY(index) + 4);
    const widths = [];
    let first = null;
    const colour = prompt.action === 'kept' ? COLOR.green : COLOR.red;
    for (const t of momentsIn(summary)) {
      const ringed = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === colour && near((item.box[1] + item.box[3]) / 2, rowY(index), 1e-6) && item.alpha > 0);
      if (ringed) { widths.push(width(ringed.box)); first ??= t; }
    }
    const full = text.length * 10.5 * 0.6 + 10;
    rising(widths.map((w) => -w), `the ring on ${prompt.id}`);
    assert.ok(distinct(widths) >= 5 && near(widths[0], full + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], full), `the ring is seen closing in on the tag of ${prompt.id}`);
    return first;
  });
  rising(firsts, 'the rings come row by row');
  assert.equal(drawnAt(summary.start + summary.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && (item.color === COLOR.green || item.color === COLOR.red)).length, 0, 'the rings are gone before the step ends');
});

test('what shipped: a red ring closes in on each first chip that shipped a wrong or unsettled label, and the notes drop in', () => {
  const beat = beatOf('shipped');
  trace.prompts.forEach((prompt, index) => {
    const status = trace.shipped.labels[index].status;
    const widths = [];
    for (const t of momentsIn(beat)) {
      const ringed = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && near((item.box[0] + item.box[2]) / 2, chipX(0) + CHIP_W / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, rowY(index), 1e-6) && item.alpha > 0);
      if (ringed) widths.push(width(ringed.box));
    }
    if (status === 'same') assert.equal(widths.length, 0, `no ring for ${prompt.id}, whose first sample was the majority`);
    else {
      rising(widths.map((w) => -w), `the ring on ${prompt.id}`);
      assert.ok(distinct(widths) >= 5 && near(widths[0], CHIP_W + 4 + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], CHIP_W + 4), `the ring is seen closing in on the first chip of ${prompt.id}`);
    }
    dropsIn((item) => item.text.startsWith(`shipped ${trace.shipped.labels[index].first}: `) && item.x === TAG_X && Math.abs(item.y - rowY(index) - 20) <= DROP + 1e-9, beat, `the note on ${prompt.id}`, rowY(index) + 20);
  });
  assert.deepEqual(trace.shipped.labels.filter((row) => row.status !== 'same').map((row) => row.id), ['p3', 'p5']);
});

test('the outro draws the threshold down the tallies, where only the kept prompts reach it, and then it leaves', () => {
  const beat = beatOf('outro');
  const x = BAR_X + trace.threshold * TALLY_W;
  const bottom = rowY(trace.prompts.length - 1) + THRESHOLD.below;
  const lengths = [];
  for (const t of momentsIn(beat)) {
    const line = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], x) && near(item.box[2], x) && item.alpha > 0);
    if (line) { lengths.push(line.box[3] - line.box[1]); assert.ok(near(line.box[1], THRESHOLD.top), 'it starts at the top'); }
  }
  rising(lengths, 'the threshold');
  assert.ok(distinct(lengths) >= 5 && near(lengths[lengths.length - 1], bottom - THRESHOLD.top), 'the threshold is seen drawn down every tally');
  const full = drawnAt(beat.start + 1.2);
  trace.prompts.forEach((prompt, index) => {
    const top = full.rects.find((item) => item.x === BAR_X && near(item.y, barY(rowY(index), 0)) && item.color === COLOR.answer[prompt.counts[0][0]]);
    assert.equal(BAR_X + top.w >= x - 1e-6, prompt.action === 'kept', `${prompt.id} ${prompt.action === 'kept' ? 'reaches' : 'falls short of'} the threshold`);
  });
  assert.equal(drawnAt(beat.start + beat.duration - 0.01).paths.filter((item) => item.color === COLOR.amber).length, 0, 'it is gone before the step ends');
});

test('the practice swaps the tags for tiers, the footer and heading drop in, and an amber ring closes in on the gold tier', () => {
  const beat = beatOf('practice');
  const end = sceneAt(timeline, trace, timeline.duration);
  end.rows.forEach((row, index) => {
    if (row.action !== 'kept') return;
    const rises = [];
    for (const t of momentsIn(beat)) {
      const old = drawnAt(t).texts.find((item) => item.text === tagOf(row, false).text && item.alpha > 0);
      if (old) rises.push(old.y);
    }
    rising(rises.map((y) => -y), `the tag of ${row.id}`);
    assert.ok(distinct(rises) >= 4 && near(rises[0], rowY(index) + 4), `the tag of ${row.id} is seen rising out`);
    dropsIn((item) => item.text === tagOf(row, true).text, beat, `the tier of ${row.id}`, rowY(index) + 4);
  });
  dropsIn((item) => item.text === 'tier', beat, 'the heading', 62);
  dropsIn((item) => item.text.startsWith('gold '), beat, 'the footer', ROW0 + trace.prompts.length * ROW_H - 10);
  const gold = end.rows.findIndex((row) => row.tier === 'gold');
  const full = tagOf(end.rows[gold], true).text.length * 10.5 * 0.6 + 10;
  const widths = [];
  for (const t of momentsIn(beat)) {
    const ringed = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near((item.box[1] + item.box[3]) / 2, rowY(gold), 1e-6) && item.alpha > 0);
    if (ringed) widths.push(width(ringed.box));
  }
  rising(widths.map((w) => -w), 'the ring on the gold tier');
  assert.ok(distinct(widths) >= 5 && near(widths[0], full + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], full), 'the ring is seen closing in on the gold tier');
  assert.equal(resting.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber).length, 0, 'it is gone from the finished picture');
});

// ------------------------------------------------------------------ further inputs
// After each rest the figure votes on two further batches, each traced by the Python solution in alternate-traces.json:
// five prompts at a threshold of 0.80, where the three of five the lesson keeps falls below it, then four prompts of
// four samples at 0.75, where a two-two split ties and a two-one-one split falls short. Each must replay its stored
// trace; its captions must state its own tallies, decisions, threshold and tiers; its rows, chips, tokens, bars, tags,
// rings and threshold must move as the lesson's do, at its own places; and every text must stay on the canvas and apart
// from the others.
const alternateTraces = read('../scenarios/majority-vote-filter-teacher-samples/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/majority-vote-filter-teacher-samples/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own) };
});
const lessonRun = { label: 'the lesson', data, trace, timeline };
// The recorder takes a rounded rectangle as the rectangle it rounds, as drawnAt does for the lesson's own run.
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(run.timeline, run.trace, seconds), run.trace);
  return out;
};
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const promptBeatsOf = (run) => run.timeline.beats.filter((beat) => beat.kind === 'prompt');
const dropsInFor = (run, match, beat, what, rest) => {
  const ys = [];
  for (const t of momentsIn(beat)) {
    const item = drawnFor(run, t).texts.find((each) => match(each) && each.alpha > 0);
    if (item) ys.push(item.y);
  }
  rising(ys, what);
  assert.ok(distinct(ys) >= 5 && near(ys[0], rest - DROP, 0.5) && near(ys[ys.length - 1], rest), `${what} drops ${DROP} px into place`);
};
const footerY = (run) => ROW0 + run.trace.prompts.length * ROW_H - 10;
// A batch read again from its samples alone, without the model: each prompt's tally in first-seen order with the
// largest counts first, its decision, the first sample that shipped and the tier.
const readBatch = (input) => {
  const each = input.samples[0].votes.length;
  let needed = 0;
  while (needed / each < input.threshold) needed += 1;
  const prompts = input.samples.map((prompt) => {
    const counts = new Map();
    for (const vote of prompt.votes) { const key = vote.trim().toLowerCase(); counts.set(key, (counts.get(key) || 0) + 1); }
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    const share = ranked[0][1] / prompt.votes.length;
    const tie = ranked.length > 1 && ranked[1][1] === ranked[0][1];
    const kept = !tie && share >= input.threshold;
    const first = prompt.votes[0].trim().toLowerCase();
    return { id: prompt.id, votes: prompt.votes, ranked, share, tie, kept, label: kept ? ranked[0][0] : null, first,
      status: kept ? (first === ranked[0][0] ? 'same' : 'minority') : 'unsettled', tier: kept ? (share === 1 ? 'gold' : 'silver') : 'dropped' };
  });
  return { each, needed, prompts };
};
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    ["5 prompts, 5 teacher samples each, taken at a temperature above zero. The threshold: 3 of 5 (0.60) must agree on the normalized answer.", "What shipped: the first sample became the label. p3's samples never settled, and p5's first sample, outage, was a minority answer: 2 of 5 labels wrong or unsettled."],
    ["p1: billing 5: agreement 1.00, unanimous. Kept as billing.", null],
    ["p2: access 3, outage 2: agreement 0.60, at the threshold. Kept as access.", null],
    ["p3: access 2, billing 2, outage 1: a tie at 2, the teacher could not settle it. Dropped.", null],
    ["p4: outage 4, billing 1: agreement 0.80. Kept as outage.", null],
    ["p5: \"Billing\" and \"billing \" normalize to billing, so billing 3, outage 1, access 1: agreement 0.60, at the threshold. Kept as billing. Without normalization every spelling would count once and the prompt would be dropped.", null],
    ["Kept 4 of 5 with the majority answer as the label; p3 waits for a human or for more samples.", null],
    ["What shipped, on the same samples: the first sample as the label. p3 got access for a prompt the teacher could not settle; p5 got outage, a minority answer against a majority: 2 of 5 labels wrong or unsettled.", null],
    ["Count the normalized answers, read the most common, compare its share with the threshold: one Counter and two comparisons turn noisy samples into labels the student can trust.", null],
    ["Practice variation: grade kept prompts gold when the teacher was unanimous and silver when a majority agreed, so the training loop can weight them.", null],
    ["gold 1 (p1 at 1.00), silver 3 (p2, p4, p5), dropped 1 (p3): the same prompts are kept, now with a grade.", null]],
  [
    ["5 prompts, 5 teacher samples each, taken at a temperature above zero. The threshold: 4 of 5 (0.80) must agree on the normalized answer.", "What shipped: the first sample became the label. p2's first sample, access, was a minority answer, and p3's and p5's samples never settled: 3 of 5 labels wrong or unsettled."],
    ["p1: outage 5: agreement 1.00, unanimous. Kept as outage.", null],
    ["p2: billing 4, access 1: agreement 0.80, at the threshold. Kept as billing.", null],
    ["p3: billing 3, access 1, outage 1: agreement 0.60 below 0.80. Dropped.", null],
    ["p4: \" access\", \"ACCESS\" and \"Access \" normalize to access, so access 4, outage 1: agreement 0.80, at the threshold. Kept as access. Without normalization every spelling would count once and the prompt would be dropped.", null],
    ["p5: outage 2, access 2, billing 1: a tie at 2, the teacher could not settle it. Dropped.", null],
    ["Kept 3 of 5 with the majority answer as the label; p3 and p5 wait for a human or for more samples.", null],
    ["What shipped, on the same samples: the first sample as the label. p2 got access, a minority answer against a majority; p3 got billing and p5 got outage for prompts the teacher could not settle: 3 of 5 labels wrong or unsettled.", null],
    ["Count the normalized answers, read the most common, compare its share with the threshold: one Counter and two comparisons turn noisy samples into labels the student can trust.", null],
    ["Practice variation: grade kept prompts gold when the teacher was unanimous and silver when a majority agreed, so the training loop can weight them.", null],
    ["gold 1 (p1 at 1.00), silver 2 (p2, p4), dropped 2 (p3, p5): the same prompts are kept, now with a grade.", null]],
  [
    ["4 prompts, 4 teacher samples each, taken at a temperature above zero. The threshold: 3 of 4 (0.75) must agree on the normalized answer.", "What shipped: the first sample became the label. p2's and p4's samples never settled, and p3's first sample, billing, was a minority answer: 3 of 4 labels wrong or unsettled."],
    ["p1: access 4: agreement 1.00, unanimous. Kept as access.", null],
    ["p2: outage 2, billing 2: a tie at 2, the teacher could not settle it. Dropped.", null],
    ["p3: \"Outage\" and \"OUTAGE \" normalize to outage, so outage 3, billing 1: agreement 0.75, at the threshold. Kept as outage. Without normalization every spelling would count once and the prompt would be dropped.", null],
    ["p4: access 2, billing 1, outage 1: agreement 0.50 below 0.75. Dropped.", null],
    ["Kept 2 of 4 with the majority answer as the label; p2 and p4 wait for a human or for more samples.", null],
    ["What shipped, on the same samples: the first sample as the label. p2 got outage and p4 got access for prompts the teacher could not settle; p3 got billing, a minority answer against a majority: 3 of 4 labels wrong or unsettled.", null],
    ["Count the normalized answers, read the most common, compare its share with the threshold: one Counter and two comparisons turn noisy samples into labels the student can trust.", null],
    ["Practice variation: grade kept prompts gold when the teacher was unanimous and silver when a majority agreed, so the training loop can weight them.", null],
    ["gold 1 (p1 at 1.00), silver 1 (p3), dropped 2 (p2, p4): the same prompts are kept, now with a grade.", null]],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    ["5 prompts, 5 teacher samples each, taken at a temperature above zero. The threshold: 3 of 5 (0.60) must agree on the normalized answer.", "What shipped: the first sample became the label. p3's samples never settled, and p5's first sample, outage, was a minority answer: 2 of 5 labels wrong or unsettled."],
    ["p1: billing 5: agreement 1.00, unanimous. Kept as billing.", null],
    ["p2: access 3, outage 2: agreement 0.60, at the threshold. Kept as access.", null],
    ["p3: access 2, billing 2, outage 1: a tie at 2, the teacher could not settle it. Dropped.", null],
    ["p4: outage 4, billing 1: agreement 0.80. Kept as outage.", null],
    ["p5: \"Billing\" and \"billing \" normalize to billing, so billing 3, outage 1, access 1: agreement 0.60, at the threshold. Kept as billing. Without normalization every spelling would count once and the prompt would be dropped.", null],
    ["Kept 4 of 5 with the majority answer as the label; p3 waits for a human or for more samples.", null],
    ["What shipped, on the same samples: the first sample as the label. p3 got access for a prompt the teacher could not settle; p5 got outage, a minority answer against a majority: 2 of 5 labels wrong or unsettled.", null],
    ["Count the normalized answers, read the most common, compare its share with the threshold: one Counter and two comparisons turn noisy samples into labels the student can trust.", null],
    ["Practice variation: grade kept prompts gold when the teacher was unanimous and silver when a majority agreed, so the training loop can weight them.", null],
    ["gold 1 (p1 at 1.00), silver 3 (p2, p4, p5), dropped 1 (p3): the same prompts are kept, now with a grade.", null]];

test('the further inputs replay what the Python solution does, and their captions state their own tallies, decisions, threshold and tiers', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) assert.deepEqual(run.trace, run.stored, `${run.label} replays its stored trace`);
  const runs = [lessonRun, ...alternates];
  assert.deepEqual(runs.map((run) => run.timeline.beats.map((beat) => [beat.caption, beat.captionLate ?? null])), CAPTIONS);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, 'the lesson\'s own captions are word for word as published');
  for (const run of runs) {
    const batch = readBatch(run.data);
    const n = batch.prompts.length;
    const t2 = run.data.threshold.toFixed(2);
    const intro = run.timeline.beats[0];
    assert.ok(intro.caption.startsWith(`${n} prompts, ${batch.each} teacher samples each`) && intro.caption.includes(`The threshold: ${batch.needed} of ${batch.each} (${t2}) must agree`), `${run.label}: the intro`);
    assert.equal(batch.needed / batch.each, run.data.threshold, `${run.label}: the intro's ${batch.needed} of ${batch.each} is the threshold itself`);
    batch.prompts.forEach((prompt, index) => {
      const caption = promptBeatsOf(run)[index].caption;
      assert.ok(caption.startsWith(`${prompt.id}: `) && caption.includes(prompt.ranked.map(([answer, count]) => `${answer} ${count}`).join(', ')), `${run.label}: ${prompt.id}'s tally`);
      if (prompt.kept) assert.ok(caption.includes(`agreement ${prompt.share.toFixed(2)}`) && caption.includes(`Kept as ${prompt.label}.`), `${run.label}: ${prompt.id} is kept`);
      else if (prompt.tie) assert.ok(caption.includes(`a tie at ${prompt.ranked[0][1]}, the teacher could not settle it. Dropped.`), `${run.label}: ${prompt.id} ties`);
      else assert.ok(caption.includes(`agreement ${prompt.share.toFixed(2)} below ${t2}. Dropped.`), `${run.label}: ${prompt.id} falls below the threshold`);
      assert.equal(caption.includes('at the threshold'), prompt.kept && prompt.share === run.data.threshold, `${run.label}: ${prompt.id} at the threshold`);
      assert.equal(caption.includes('unanimous'), prompt.kept && prompt.share === 1, `${run.label}: ${prompt.id} unanimous`);
      const respelled = prompt.votes.filter((vote) => vote !== vote.trim().toLowerCase());
      assert.equal(caption.includes('Without normalization every spelling would count once and the prompt would be dropped.'), respelled.length > 0, `${run.label}: ${prompt.id}'s note on normalization`);
      for (const vote of respelled) assert.ok(caption.includes(`"${vote}"`), `${run.label}: ${prompt.id} names "${vote}"`);
      if (respelled.length) assert.equal(new Set(prompt.votes).size, batch.each, `${run.label}: every raw spelling of ${prompt.id} differs, so each would count once`);
    });
    const waiting = batch.prompts.filter((prompt) => !prompt.kept).map((prompt) => prompt.id);
    assert.ok(beatIn(run, 'summary').caption.startsWith(`Kept ${n - waiting.length} of ${n} with the majority answer as the label; ${waiting.join(' and ')} wait${waiting.length === 1 ? 's' : ''} for a human`), `${run.label}: the summary`);
    const wrong = batch.prompts.filter((prompt) => prompt.status !== 'same');
    const shipped = beatIn(run, 'shipped').caption;
    for (const caption of [shipped, intro.captionLate]) assert.ok(caption.endsWith(`: ${wrong.length} of ${n} labels wrong or unsettled.`), `${run.label}: what shipped counts ${wrong.length}`);
    for (const prompt of wrong) {
      assert.ok(shipped.includes(`${prompt.id} got ${prompt.first}`), `${run.label}: what shipped names ${prompt.id}'s first sample`);
      assert.ok(intro.captionLate.includes(prompt.status === 'minority' ? `${prompt.id}'s first sample, ${prompt.first}, was a minority answer` : `${prompt.id}'s`), `${run.label}: the intro names ${prompt.id}`);
    }
    const unsettled = wrong.filter((prompt) => prompt.status === 'unsettled').map((prompt) => `${prompt.id}'s`);
    assert.ok(intro.captionLate.includes(`${unsettled.join(' and ')} samples never settled`), `${run.label}: the unsettled prompts are named together`);
    const tierOfRun = (tier) => batch.prompts.filter((prompt) => prompt.tier === tier).map((prompt) => prompt.id);
    assert.ok(beatIn(run, 'practice').caption.startsWith(`gold ${tierOfRun('gold').length} (${tierOfRun('gold').join(', ')} at 1.00), silver ${tierOfRun('silver').length} (${tierOfRun('silver').join(', ')}), dropped ${tierOfRun('dropped').length} (${tierOfRun('dropped').join(', ')})`), `${run.label}: the tiers`);
  }
  assert.deepEqual(alternates.map((run) => [run.data.threshold, run.trace.prompts.length, run.trace.prompts[0].votes.length, run.trace.kept, run.trace.shipped.wrong]), [[0.8, 5, 5, 3, 3], [0.75, 4, 4, 2, 3]]);
});

test('each further input: its rows drop in one after another', () => {
  for (const run of alternates) {
    const firsts = run.trace.prompts.map((prompt, index) => {
      let first = null;
      const ys = [];
      for (const t of momentsIn(beatIn(run, 'intro'))) {
        const id = drawnFor(run, t).texts.find((item) => item.text === prompt.id && item.x === 32 && item.alpha > 0);
        if (id) { ys.push(id.y); first ??= t; }
      }
      rising(ys, `${run.label}: ${prompt.id}`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], rowY(index) + 4 - DROP, 0.5) && near(ys[ys.length - 1], rowY(index) + 4), `${run.label}: ${prompt.id} is seen dropping in`);
      return first;
    });
    rising(firsts, `${run.label}: the rows come in order`);
    assert.equal(new Set(firsts).size, run.trace.prompts.length);
  }
});

test('each further input: the highlight slides from row to row as each prompt beat begins', () => {
  for (const run of alternates) {
    promptBeatsOf(run).forEach((beat) => {
      const rows = momentsIn(beat).map((t) => {
        const panel = drawnFor(run, t).paths.find((item) => item.kind === 'fill' && item.color === COLOR.panel && near(width(item.box), 852));
        return (panel.box[1] + 20 - ROW0) / ROW_H;
      });
      rising(rows, `${run.label}: the highlight of ${run.trace.prompts[beat.index].id}`);
      const from = beat.index > 0 ? beat.index - 1 : -DROP / ROW_H;
      assert.ok(distinct(rows.map((row) => row * ROW_H)) >= 5 && near(rows[0], from, 0.05) && near(rows[rows.length - 1], beat.index), `${run.label}: the highlight is seen moving onto ${run.trace.prompts[beat.index].id}`);
    });
  }
});

test('each further input: a respelled chip snaps to its normalized spelling inside an amber ring that closes in', () => {
  const seen = alternates.map((run) => {
    let count = 0;
    run.trace.prompts.forEach((prompt, index) => {
      const beat = promptBeatsOf(run)[index];
      prompt.votes.forEach((vote, i) => {
        if (vote === prompt.normalized[i]) return;
        count += 1;
        const centre = chipX(i) + CHIP_W / 2;
        const widths = [];
        const old = [];
        const fresh = [];
        for (const t of momentsIn(beat)) {
          const drawn = drawnFor(run, t);
          const ringed = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near((item.box[0] + item.box[2]) / 2, centre, 1e-6));
          if (ringed) widths.push(width(ringed.box));
          const inRow = (item) => near(item.x, centre) && Math.abs(item.y - rowY(index) - 4) <= DROP + 1e-9 && item.alpha > 0;
          const before = drawn.texts.find((item) => item.text === vote && inRow(item));
          if (before) old.push(before.y);
          const after = drawn.texts.find((item) => item.text === prompt.normalized[i] && inRow(item));
          if (after) fresh.push(after.y);
        }
        rising(widths.map((w) => -w), `${run.label}: the ring on "${vote}"`);
        assert.ok(distinct(widths) >= 5 && widths[0] > CHIP_W + 2 * CLOSE_IN * 0.8 && near(widths[widths.length - 1], CHIP_W), `${run.label}: the ring is seen closing in on "${vote}"`);
        rising(old.map((y) => -y), `${run.label}: "${vote}"`);
        assert.ok(distinct(old) >= 4 && near(old[0], rowY(index) + 4), `${run.label}: "${vote}" is seen rising out`);
        rising(fresh, `${run.label}: "${prompt.normalized[i]}"`);
        assert.ok(distinct(fresh) >= 4 && near(fresh[fresh.length - 1], rowY(index) + 4), `${run.label}: "${prompt.normalized[i]}" is seen dropping in`);
      });
    });
    return count;
  });
  assert.deepEqual(seen, [3, 2], 'three spellings of access, then two of outage');
});

test('each further input: each chip sends a token into the tally, landing as it is counted, while the bar of its answer grows a unit to meet it', () => {
  for (const run of alternates) {
    const each = run.trace.prompts[0].votes.length;
    const unitOf = TALLY_W / each;
    run.trace.prompts.forEach((prompt, index) => {
      const beat = promptBeatsOf(run)[index];
      const y = rowY(index);
      const ranks = prompt.counts.map(([answer]) => answer);
      const lines = prompt.normalized.map((answer, i) => {
        const slot = prompt.normalized.slice(0, i + 1).filter((vote) => vote === answer).length;
        return { answer, land: FEED_AT + (i + 1) * FEED_EACH, from: [chipX(i) + CHIP_W / 2, y - TAKEOFF], to: [BAR_X + slot * unitOf, barY(y, ranks.indexOf(answer)) + 4.5], shares: [] };
      });
      const bars = Object.fromEntries(ranks.map((answer) => [answer, []]));
      for (const t of momentsIn(beat)) {
        const local = t - beat.start;
        const drawn = drawnFor(run, t);
        for (const token of drawn.paths.filter((item) => item.kind === 'fill' && near(width(item.box), TOKEN) && near(item.box[3] - item.box[1], TOKEN))) {
          const centre = [(token.box[0] + token.box[2]) / 2, (token.box[1] + token.box[3]) / 2];
          const match = lines.findIndex((line) => {
            const share = (centre[0] - line.from[0]) / (line.to[0] - line.from[0]);
            return share >= -1e-9 && share <= 1 + 1e-9 && near(centre[1], line.from[1] + (line.to[1] - line.from[1]) * share, 1e-6) && local >= line.land - FLY - 1e-9 && local < line.land + 1e-9 && token.color === COLOR.answer[line.answer];
          });
          assert.ok(match >= 0, `${run.label}: every token keeps to the straight way of its chip, in its answer's colour, while that chip waits to be counted (${prompt.id} at ${local.toFixed(2)})`);
          lines[match].shares.push((centre[0] - lines[match].from[0]) / (lines[match].to[0] - lines[match].from[0]));
        }
        prompt.counts.forEach(([answer], rank) => {
          const fill = drawn.rects.find((item) => item.x === BAR_X && near(item.y, barY(y, rank)) && item.color === COLOR.answer[answer]);
          bars[answer].push(fill ? fill.w : 0);
        });
      }
      assert.equal(lines.length, each);
      lines.forEach((line, i) => {
        rising(line.shares, `${run.label}: the token of chip ${i + 1} of ${prompt.id}`);
        assert.ok(distinct(line.shares.map((share) => share * 100)) >= 5 && line.shares[0] < 0.2 && line.shares[line.shares.length - 1] > 0.8, `${run.label}: the token of chip ${i + 1} of ${prompt.id} is seen flying into the tally`);
      });
      for (const [answer, total] of prompt.counts) {
        const widths = bars[answer];
        rising(widths, `${run.label}: the bar of ${answer} in ${prompt.id}`);
        assert.ok(near(widths[widths.length - 1], total * unitOf, 1e-6), `${run.label}: the bar of ${answer} in ${prompt.id} ends at its count`);
        assert.ok(widths.some((w) => w > 1e-6 && Math.abs(w / unitOf - Math.round(w / unitOf)) > 0.1), `${run.label}: the bar of ${answer} in ${prompt.id} is seen growing between whole units`);
      }
    });
  }
});

test('each further input: each decision drops in at the column its longest tag allows, and the summary rings the kept tags in green and the dropped ones in red, inside the canvas', () => {
  // The column: at TAG_X for the lesson, and 11 px further left for a batch whose drop below the threshold reads in 34
  // characters, so its ring, closing in from CLOSE_IN outside a tag 0.6 em a character wide, stays on the canvas.
  assert.deepEqual([lessonRun, ...alternates].map((run) => tagXOf(run.trace)), [TAG_X, 673, 673]);
  for (const run of alternates) {
    const tagX = tagXOf(run.trace);
    assert.ok(tagX - 20 > BAR_X + TALLY_W + 6 + 9.5 * 0.6, `${run.label}: the column starts clear of the tally counts`);
    const summary = beatIn(run, 'summary');
    const end = sceneAt(run.timeline, run.trace, run.timeline.duration);
    const firsts = run.trace.prompts.map((prompt, index) => {
      const text = tagOf(end.rows[index], false).text;
      dropsInFor(run, (item) => item.text === text && item.x === tagX, promptBeatsOf(run)[index], `${run.label}: the decision on ${prompt.id}`, rowY(index) + 4);
      const full = text.length * 10.5 * 0.6 + 10;
      const colour = prompt.action === 'kept' ? COLOR.green : COLOR.red;
      const widths = [];
      let first = null;
      for (const t of momentsIn(summary)) {
        const ringed = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === colour && near((item.box[1] + item.box[3]) / 2, rowY(index), 1e-6) && item.alpha > 0);
        if (!ringed) continue;
        widths.push(width(ringed.box));
        first ??= t;
        assert.ok(near((ringed.box[0] + ringed.box[2]) / 2, tagX - 5 + full / 2, 1e-6), `${run.label}: the ring on ${prompt.id} is centred on its tag`);
        assert.ok(ringed.box[2] + 0.75 < W, `${run.label}: the ring on ${prompt.id} stays on the canvas at ${t.toFixed(2)}`);
      }
      rising(widths.map((w) => -w), `${run.label}: the ring on ${prompt.id}`);
      assert.ok(distinct(widths) >= 5 && near(widths[0], full + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], full), `${run.label}: the ring is seen closing in on the tag of ${prompt.id}`);
      return first;
    });
    rising(firsts, `${run.label}: the rings come row by row`);
    assert.equal(drawnFor(run, summary.start + summary.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && (item.color === COLOR.green || item.color === COLOR.red)).length, 0, `${run.label}: the rings are gone before the step ends`);
  }
});

test('each further input: what shipped closes a red ring on each first chip that shipped a wrong or unsettled label, and the notes and the footer drop in', () => {
  for (const run of alternates) {
    const tagX = tagXOf(run.trace);
    const beat = beatIn(run, 'shipped');
    run.trace.prompts.forEach((prompt, index) => {
      const label = run.trace.shipped.labels[index];
      const widths = [];
      for (const t of momentsIn(beat)) {
        const ringed = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && near((item.box[0] + item.box[2]) / 2, chipX(0) + CHIP_W / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, rowY(index), 1e-6) && item.alpha > 0);
        if (ringed) widths.push(width(ringed.box));
      }
      if (label.status === 'same') assert.equal(widths.length, 0, `${run.label}: no ring for ${prompt.id}, whose first sample was the majority`);
      else {
        rising(widths.map((w) => -w), `${run.label}: the ring on ${prompt.id}`);
        assert.ok(distinct(widths) >= 5 && near(widths[0], CHIP_W + 4 + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], CHIP_W + 4), `${run.label}: the ring is seen closing in on the first chip of ${prompt.id}`);
      }
      dropsInFor(run, (item) => item.text === `shipped ${label.first}: ${label.status}` && item.x === tagX && Math.abs(item.y - rowY(index) - 20) <= DROP + 1e-9, beat, `${run.label}: the note on ${prompt.id}`, rowY(index) + 20);
    });
    dropsInFor(run, (item) => item.text === `what shipped: ${run.trace.shipped.wrong} of ${run.trace.prompts.length} first-sample labels wrong or unsettled` && item.x === 300, beat, `${run.label}: the footer`, footerY(run));
  }
  assert.deepEqual(alternates.map((run) => run.trace.shipped.labels.filter((row) => row.status !== 'same').map((row) => row.id)), [['p2', 'p3', 'p5'], ['p2', 'p3', 'p4']]);
});

test('each further input: the outro draws its threshold down the tallies, where only the kept prompts reach it, and then it leaves', () => {
  for (const run of alternates) {
    const beat = beatIn(run, 'outro');
    const x = BAR_X + run.trace.threshold * TALLY_W;
    const bottom = rowY(run.trace.prompts.length - 1) + THRESHOLD.below;
    const unitOf = TALLY_W / run.trace.prompts[0].votes.length;
    const lengths = [];
    for (const t of momentsIn(beat)) {
      const line = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], x) && near(item.box[2], x) && item.alpha > 0);
      if (line) { lengths.push(line.box[3] - line.box[1]); assert.ok(near(line.box[1], THRESHOLD.top), `${run.label}: it starts at the top`); }
    }
    rising(lengths, `${run.label}: the threshold`);
    assert.ok(distinct(lengths) >= 5 && near(lengths[lengths.length - 1], bottom - THRESHOLD.top), `${run.label}: the threshold is seen drawn down every tally`);
    const full = drawnFor(run, beat.start + 1.2);
    assert.ok(full.texts.some((item) => item.text === `threshold ${run.trace.threshold.toFixed(2)}` && near(item.x, x) && item.alpha > 0), `${run.label}: the threshold is labelled at its place`);
    run.trace.prompts.forEach((prompt, index) => {
      const top = full.rects.find((item) => item.x === BAR_X && near(item.y, barY(rowY(index), 0)) && item.color === COLOR.answer[prompt.counts[0][0]]);
      assert.ok(near(top.w, prompt.counts[0][1] * unitOf, 1e-6), `${run.label}: ${prompt.id}'s top bar is its count`);
      assert.equal(BAR_X + top.w >= x - 1e-6, prompt.action === 'kept', `${run.label}: ${prompt.id} ${prompt.action === 'kept' ? 'reaches' : 'falls short of'} the threshold`);
    });
    assert.equal(drawnFor(run, beat.start + beat.duration - 0.01).paths.filter((item) => item.color === COLOR.amber).length, 0, `${run.label}: it is gone before the step ends`);
  }
});

test('each further input: the practice swaps the tags for tiers at the column, the footer and heading drop in, and an amber ring closes in on the gold tier', () => {
  for (const run of alternates) {
    const tagX = tagXOf(run.trace);
    const beat = beatIn(run, 'practice');
    const end = sceneAt(run.timeline, run.trace, run.timeline.duration);
    end.rows.forEach((row, index) => {
      if (row.action !== 'kept') return;
      const rises = [];
      for (const t of momentsIn(beat)) {
        const old = drawnFor(run, t).texts.find((item) => item.text === tagOf(row, false).text && item.x === tagX && item.alpha > 0);
        if (old) rises.push(old.y);
      }
      rising(rises.map((y) => -y), `${run.label}: the tag of ${row.id}`);
      assert.ok(distinct(rises) >= 4 && near(rises[0], rowY(index) + 4), `${run.label}: the tag of ${row.id} is seen rising out`);
      dropsInFor(run, (item) => item.text === tagOf(row, true).text && item.x === tagX, beat, `${run.label}: the tier of ${row.id}`, rowY(index) + 4);
    });
    dropsInFor(run, (item) => item.text === 'tier' && item.x === tagX, beat, `${run.label}: the heading`, 62);
    const counts = run.trace.practice.counts;
    dropsInFor(run, (item) => item.text === `gold ${counts.gold}, silver ${counts.silver}, dropped ${counts.dropped}` && item.x === 300, beat, `${run.label}: the footer`, footerY(run));
    const gold = end.rows.findIndex((row) => row.tier === 'gold');
    const full = tagOf(end.rows[gold], true).text.length * 10.5 * 0.6 + 10;
    const widths = [];
    for (const t of momentsIn(beat)) {
      const ringed = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near((item.box[1] + item.box[3]) / 2, rowY(gold), 1e-6) && item.alpha > 0);
      if (!ringed) continue;
      widths.push(width(ringed.box));
      assert.ok(near((ringed.box[0] + ringed.box[2]) / 2, tagX - 5 + full / 2, 1e-6), `${run.label}: the ring is centred on the gold tier`);
    }
    rising(widths.map((w) => -w), `${run.label}: the ring on the gold tier`);
    assert.ok(distinct(widths) >= 5 && near(widths[0], full + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], full), `${run.label}: the ring is seen closing in on the gold tier`);
    assert.equal(drawnFor(run, run.timeline.duration).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber).length, 0, `${run.label}: it is gone from the finished picture`);
  }
});

test('each further input: every sampled moment is consistent, decided rows only accumulate and tallies never exceed their totals', () => {
  for (const run of alternates) {
    const each = run.trace.prompts[0].votes.length;
    let decided = 0;
    for (let t = 0; t <= run.timeline.duration; t += 0.25) {
      const scene = sceneAt(run.timeline, run.trace, t);
      assert.ok(scene.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.ok(scene.decidedSoFar >= decided, `${run.label}: decisions vanished at ${t}`);
      decided = scene.decidedSoFar;
      assert.ok(scene.keptSoFar <= scene.decidedSoFar);
      assert.equal(scene.rows.length, run.trace.prompts.length);
      for (const row of scene.rows) {
        assert.ok(row.fed >= 0 && row.fed <= each && row.normalized >= 0 && row.normalized <= 1 && row.decided >= 0 && row.decided <= 1);
        for (const c of row.counts) assert.ok(c.count <= c.total, `${run.label}: ${row.id} ${c.answer} over its total at ${t}`);
      }
    }
    const last = sceneAt(run.timeline, run.trace, run.timeline.duration);
    assert.deepEqual([last.keptSoFar, last.decidedSoFar, last.finished], [run.trace.kept, run.trace.prompts.length, true], run.label);
    assert.deepEqual(last.rows.map((row) => row.tier), run.trace.practice.tiers.map((row) => row.tier), run.label);
  }
});

const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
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
// half of tenths or is there on a frame a reader rests on (the start of a step, the finished picture).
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

test('the layout detectors, pointed at the lesson\'s own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet', () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  // Positive control in motion: in the shipped step each note drops in from just under its row's tag, so while it is
  // faint the strict detector sees it meet the tag; the site's rule, which counts only texts of alpha 0.6 or more, never
  // does, and the note is clear of the tag long before it is solid.
  const meeting = '"kept: billing (1.00)" meets "shipped billing: same"';
  const faint = momentsIn(beatOf('shipped')).filter((t) => strictIn(drawnFor(lessonRun, t)).includes(meeting));
  assert.ok(faint.length >= 2 && faint.length * 0.02 < 0.5, `p1's note is seen meeting its tag on ${faint.length} frames`);
  for (const t of faint) {
    const note = drawnFor(lessonRun, t).texts.find((item) => item.text === 'shipped billing: same');
    assert.ok(note.alpha > 0 && note.alpha < 0.6, `the note is faint while it meets the tag (alpha ${note.alpha.toFixed(2)} at ${t.toFixed(2)})`);
    assert.ok(!crowdedIn(drawnFor(lessonRun, t)).some((finding) => finding.includes('shipped billing: same')), `the site's rule does not count it at ${t.toFixed(2)}`);
  }
  // And on a solid picture: a copy of p1's id drawn 2 px to the right overlaps it by the site's rule, and one drawn at the
  // right edge leaves the canvas.
  const finished = drawnFor(lessonRun, lessonRun.timeline.duration);
  const id = finished.texts.find((item) => item.text === 'p1' && item.x === 32);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...id, x: 34 }] }), ['"p1" overlaps "p1"']);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...id, x: W - 5 }] }), ['"p1" leaves the canvas']);
});

test('each further input: every text stays on the canvas and apart from the others, by the site\'s rule in motion and strictly at rest', () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], run.label);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label} at ${t.toFixed(2)}`);
  }
});
