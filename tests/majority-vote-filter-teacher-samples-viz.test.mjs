// The lesson animation must replay the real majority vote: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, normalize, tally, decide, filterSamples, tierOf, W, H } from '../scenarios/majority-vote-filter-teacher-samples/visuals/votesModel.js';
import { DROP, CLOSE_IN, FLY, TOKEN, TAKEOFF, FEED_AT, FEED_EACH, COLOR, ROW0, ROW_H, CHIP_W, TALLY_W, TAG_X, BAR_X, rowY, chipX, barY, THRESHOLD, tagOf } from '../scenarios/majority-vote-filter-teacher-samples/visuals/votesModel.js';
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
