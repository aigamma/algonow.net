// The lesson animation must replay the real plan: its trace is compared with
// the fixture the Python suite derives from solution.py and practice_answer.py,
// its timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, buildManifest, planIngest, W, H } from '../scenarios/incremental-ingest-by-content-hash/visuals/ingestDiffModel.js';
import { DROP, CLOSE_IN, COLOR, LX, LW, RX, ROW_Y, ROW_H, PLAN_Y, CHIP_H, rowTop, chipY, moveCurve, ringBox } from '../scenarios/incremental-ingest-by-content-hash/visuals/ingestDiffModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/incremental-ingest-by-content-hash/python/fixtures/documents.json');
const expected = read('../scenarios/incremental-ingest-by-content-hash/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.rows.map((row) => [row.id, row.decision]), [['d1', 'unchanged'], ['d2', 'changed'], ['d3', 'unchanged'], ['d5', 'unchanged'], ['d6', 'new'], ['d4', 'deleted']]);
  assert.deepEqual(trace.practice.rows.map((row) => [row.id, row.decision]), [['d1', 'unchanged'], ['d2', 'changed'], ['d3', 'unchanged'], ['d5', 'unchanged'], ['d6', 'moved']]);
  assert.equal(trace.practice.rows[4].from, 'd4');
  assert.throws(() => buildManifest([...data.current, { id: 'd1', text: 'again', sha256: 'ff' }]), /duplicate document id 'd1'/);
  const previous = buildManifest(data.previous);
  assert.deepEqual(planIngest({}, data.current).rows.map((row) => row.decision), ['new', 'new', 'new', 'new', 'new'], 'an empty manifest makes everything new');
  assert.deepEqual(planIngest(previous, data.previous).rows.map((row) => row.decision), ['unchanged', 'unchanged', 'unchanged', 'unchanged', 'unchanged'], 'identical runs plan nothing');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'doc' || b.kind === 'deleted')) assert.ok(beat.duration >= 2.2 && beat.duration <= 3, 'about three seconds per decision');
  assert.equal(kinds.filter((kind) => kind === 'doc').length, data.current.length);
  assert.equal(kinds.filter((kind) => kind === 'deleted').length, 1);
  assert.deepEqual(kinds.filter((kind) => kind !== 'doc' && kind !== 'deleted'), ['intro', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured hashes and decisions, and the scenes end in the right states', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['5 embeddings on an export of 5', 'd1: hash 37182e256ecf equals the manifest\'s 37182e256ecf: unchanged, skipped',
    'd2: hash 462cbf1e668d differs from the manifest\'s f3a147442ac1: changed, re-embed', 'the manifest has no d6: new, embed',
    'd4 is in the manifest but not in tonight\'s export: deleted', 'embed 2 (d2, d6), delete 1 (d4), skip 3 (d1, d3, d5)', '3 of 5 embeddings saved, 60 percent',
    'Look at d6 and d4: the same hash', 'd4 -> d6, so nothing is deleted', 'embed 1 (d2), moved 1 (d4 -> d6), delete 0 (none), skip 3 (d1, d3, d5): 80 percent saved']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + 1.0);
  assert.deepEqual(atOutro.currentRows.map((row) => row.decision), ['unchanged', 'changed', 'unchanged', 'unchanged', 'new']);
  assert.deepEqual(atOutro.previousRows.map((row) => row.state), ['match', 'differs', 'match', 'deleted', 'match']);
  assert.deepEqual([atOutro.plan.embed, atOutro.plan.delete, atOutro.plan.skip, atOutro.plan.saved_percent, atOutro.plan.practice], [2, 1, 3, 60, false]);
  assert.ok(atOutro.plan.alpha === 1);
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.currentRows[4].decision, 'moved');
  assert.equal(end.currentRows[4].fromId, 'd4');
  assert.equal(end.previousRows[3].state, 'moved');
  assert.deepEqual([end.plan.embed, end.plan.moved, end.plan.delete, end.plan.skip, end.plan.saved_percent, end.plan.practice], [1, 1, 0, 3, 80, true]);
  assert.equal(end.moveLinks.length, 1);
  assert.equal(end.finished, true);
});

test('each document beat hashes, glides to its manifest row, and decides, in order', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'doc')) {
    const early = sceneAt(timeline, trace, data, beat.start + 0.05);
    const row = early.currentRows.find((r) => r.id === beat.row.id);
    assert.equal(row.decision, null, `${beat.row.id} is undecided at the start of its beat`);
    const mid = sceneAt(timeline, trace, data, beat.start + 1.0);
    assert.ok(mid.link && mid.link.progress > 0 && mid.link.progress < 1, `${beat.row.id} connector in flight`);
    assert.equal(mid.currentRows.find((r) => r.id === beat.row.id).hashAlpha, 1, 'the hash is shown before the glide ends');
    const late = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.05);
    assert.equal(late.currentRows.find((r) => r.id === beat.row.id).decision, beat.row.decision);
    assert.equal(late.link.progress, 1);
  }
});

test('every sampled moment is consistent: decisions only accumulate, the plan appears once, captions present', () => {
  let decidedBefore = 0;
  let planSeen = false;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.equal(scene.previousRows.length, data.previous.length);
    assert.equal(scene.currentRows.length, data.current.length);
    const decided = scene.currentRows.filter((row) => row.decision !== null).length;
    assert.ok(decided >= decidedBefore, `decisions vanished at ${t}`);
    decidedBefore = decided;
    for (const row of scene.currentRows) assert.ok(row.hashAlpha >= 0 && row.hashAlpha <= 1 && row.alpha >= 0 && row.alpha <= 1);
    if (scene.plan.alpha > 0) planSeen = true;
    if (planSeen && scene.beat !== 'outro') assert.equal(scene.plan.alpha, 1, `plan stays once shown at ${t}`);
  }
  assert.ok(planSeen);
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (key === 'measureText' ? () => ({ width: 60 }) : (...args) => { calls.add(String(key)); return undefined; })),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.6, 4.5, 6, 8.5, 11, 13.8, 16, 17.5, 19, 20.5, 22, 23.5, 25, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder, with the canvas state that save and restore keep, rounded rectangles recorded as rectangles, every
// straight segment recorded with its two ends, and every cubic curve with its control points.
const measureCtx = { measureText: (text) => ({ width: String(text).length * 6 }) };      // as the recorder measures
const drawnAt = (seconds, run = { timeline, trace, data }) => {      // the lesson's own input unless another is given
  const out = motionRecorder(W, H);
  const state = { globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'start' };
  const stack = [];
  const segments = [];
  const curves = [];
  let at = null;
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'roundRect') return (x, y, w, h) => target.rect(x, y, w, h);
      if (key === 'measureText') return measureCtx.measureText;
      if (key === 'save') return () => stack.push({ ...state });
      if (key === 'restore') return () => { const saved = stack.pop(); if (saved) for (const [name, value] of Object.entries(saved)) { state[name] = value; target[name] = value; } };
      if (key === 'moveTo') return (x, y) => { at = [x, y]; target.moveTo(x, y); };
      if (key === 'lineTo') return (x, y) => { segments.push({ from: at, to: [x, y], color: state.strokeStyle, alpha: state.globalAlpha }); at = [x, y]; target.lineTo(x, y); };
      if (key === 'bezierCurveTo') return (x1, y1, x2, y2, x, y) => { curves.push({ from: at, c1: [x1, y1], c2: [x2, y2], to: [x, y], color: state.strokeStyle, alpha: state.globalAlpha }); at = [x, y]; };
      return target[key];
    },
    set: (target, key, value) => { state[key] = value; target[key] = value; return true; },
  });
  const scene = sceneAt(run.timeline, run.trace, run.data, seconds);
  drawScene(ctx, scene);
  return { ...out, segments, curves, scene };
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const framesIn = (beat) => momentsIn(beat).map((t) => [t, drawnAt(t)]);
const beatsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
const endOf = (beat) => drawnAt(beat.start + beat.duration - 1e-6);
const centred = (item, box) => near((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6);
const boxOf = (ring, scene) => ringBox(measureCtx, scene, ring);
const RING_COLORS = [COLOR.red, COLOR.green, COLOR.blue, COLOR.amber];
// Every box a ring could close on in a scene: an export row, a hash on either side, "no such id", a badge, a label.
const candidates = (scene) => [
  ...data.current.map((doc, index) => ({ kind: 'row', side: 'current', index })),
  ...data.previous.map((doc, index) => ({ kind: 'chip', side: 'previous', index })),
  ...data.current.map((doc, index) => ({ kind: 'chip', side: 'current', index })),
  { kind: 'nosuch', side: 'gap', index: 0 },
  ...scene.currentRows.filter((row) => row.decision).map((row) => ({ kind: 'badge', side: 'current', index: row.index })),
  ...scene.previousRows.filter((row) => row.state === 'deleted' || row.state === 'moved').map((row) => ({ kind: 'label', side: 'previous', index: row.index })),
].map((ring) => boxOf(ring, scene));
// A ring stands at least as wide as its box (a row border or a badge outline is narrower than the ring around it).
const isRing = (item, scene) => item.kind === 'stroke' && item.alpha > 0 && RING_COLORS.includes(item.color) && candidates(scene).some((box) => centred(item, box) && item.box[2] - item.box[0] >= box[2] - 1e-6);
const ys = (frames, find) => frames.map(([, drawn]) => drawn.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.y);
// A text that drops (or, with `below`, rises) DROP px into its place and settles there.
const comesIn = (values, rest, what, below = false) => {
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && near(values[0], rest + (below ? DROP : -DROP), 1) && near(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
};
// A ring seen closing in on its box from CLOSE_IN px out, in its colour; gives the moment it was first seen.
const closing = (frames, ring, color, what) => {
  const box = boxOf(ring, frames[0][1].scene);
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.alpha > 0 && item.color === color && centred(item, box) && item.box[2] - item.box[0] >= box[2] - 1e-6);
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
// The plan's items in a row, each placed after the one before as the recorder measures them.
const itemsOf = (labels) => { let x = LX + 12; return labels.map((label) => { const at = x; x += label.length * 6 + 28; return { label, x: at }; }); };
const itemsComeIn = (frames, labels) => {
  const firsts = itemsOf(labels).map(({ label, x }) => {
    const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === label && near(item.x, x) && item.alpha > 0)]).filter(([, item]) => item);
    comesIn(seen.map(([, item]) => item.y), PLAN_Y + 48, `"${label}"`);
    return seen[0][0];
  });
  rising(firsts, 'one item after another');
  assert.equal(distinct(firsts), labels.length, 'one item after another');
  return firsts;
};
const d4 = data.previous.findIndex((doc) => doc.id === 'd4');
const d6 = data.current.findIndex((doc) => doc.id === 'd6');
const BADGE_X = (LX + LW + RX) / 2;

test('the manifest rows drop in one after another, then the export rows; the shipped line drops in, and an amber ring passes over every export row, each embedded again', () => {
  const frames = framesIn(beatsOf('intro')[0]);
  const columns = [[data.previous, LX, 'manifest'], [data.current, RX, 'export']].map(([docs, x, what]) => {
    const firsts = docs.map((doc, index) => {
      const seen = frames.map(([t, drawn]) => [t, drawn, drawn.texts.find((item) => item.text === doc.id && near(item.x, x + 10) && item.alpha > 0)]).filter(([, , item]) => item);
      comesIn(seen.map(([, , item]) => item.y), rowTop(index) + 17, `the ${what} row ${doc.id}`);
      for (const [, drawn, id] of seen) assert.ok(drawn.texts.some((item) => near(item.x, x + 40) && near(item.y, id.y, 1e-9)), `the text of ${doc.id} moves with its id`);
      return seen[0][0];
    });
    rising(firsts, `one ${what} row after another`);
    assert.equal(distinct(firsts), docs.length);
    return firsts;
  });
  assert.ok(Math.max(...columns[0]) < Math.min(...columns[1]), 'the manifest first, then the export');
  comesIn(ys(frames, (item) => item.text === `what shipped: re-embed all ${data.current.length}, every night` && near(item.x, 28)), 54, 'the shipped line');
  const rings = data.current.map((doc, index) => closing(frames, { kind: 'row', side: 'current', index }, COLOR.amber, `the export row ${doc.id}`));
  rising(rings, 'one export row after another');
  assert.equal(distinct(rings), data.current.length);
});

test('in each document beat the hash rises in under its text before the line leaves it, and the decision badge drops in between the columns', () => {
  for (const beat of beatsOf('doc')) {
    const frames = framesIn(beat);
    const index = data.current.findIndex((doc) => doc.id === beat.row.id);
    const chip = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === `sha256 ${beat.row.current.slice(0, 12)}` && near(item.x, RX + 16) && item.alpha > 0)]).filter(([, item]) => item);
    comesIn(chip.map(([, item]) => item.y), rowTop(index) + 37, `the hash of ${beat.row.id}`, true);
    const settled = chip.find(([, item]) => near(item.y, rowTop(index) + 37, 1e-9))[0];
    const leaves = frames.find(([, drawn]) => drawn.segments.some((segment) => segment.alpha > 0 && near(segment.from[0], RX + 10) && near(segment.from[1], chipY(index))))[0];
    assert.ok(settled <= leaves + 1e-9, `the hash of ${beat.row.id} is in place before the line leaves it`);
    const label = { unchanged: 'unchanged: skip', changed: 'changed: embed', new: 'new: embed' }[beat.row.decision];
    const rest = rowTop(index) + 15;
    comesIn(ys(frames, (item) => item.text === label && near(item.x, BADGE_X) && item.y > rest - DROP - 1 && item.y <= rest + 1e-9), rest, `the badge of ${beat.row.id}`);
  }
});

test('as each line arrives a ring closes on the manifest hash it was compared with: green where the hashes are equal, blue where they differ, and for d6, whose id has no row, amber on "no such id"', () => {
  for (const beat of beatsOf('doc')) {
    const frames = framesIn(beat);
    const from = data.current.findIndex((doc) => doc.id === beat.row.id);
    if (beat.row.decision === 'new') {
      assert.equal(trace.previous[beat.row.id], undefined, `${beat.row.id} has no manifest row`);
      const at = closing(frames, { kind: 'nosuch', side: 'gap', index: 0 }, COLOR.amber, '"no such id"');
      assert.ok(frames.find(([t]) => t === at)[1].texts.some((item) => item.text === 'no such id'), 'the ring comes with the words');
      continue;
    }
    const index = data.previous.findIndex((doc) => doc.id === beat.row.id);
    const equal = trace.previous[beat.row.id] === beat.row.current;
    assert.equal(equal, beat.row.decision === 'unchanged');
    const color = equal ? COLOR.green : COLOR.blue;
    const at = closing(frames, { kind: 'chip', side: 'previous', index }, color, `the manifest hash of ${beat.row.id}`);
    const [, drawn] = frames.find(([t]) => t === at);
    assert.ok(drawn.segments.some((segment) => segment.color === color && near(segment.from[1], chipY(from)) && near(segment.to[0], LX + 128, 1e-9) && near(segment.to[1], chipY(index), 1e-9)), `the line from ${beat.row.id} has arrived when the ring comes`);
  }
});

test('in the d4 beat the red dashed line sweeps out of its row, the deletion label rises in beside its hash, and a red ring closes on that hash: no document tonight carries its id', () => {
  const [beat] = beatsOf('deleted');
  assert.equal(beat.row.id, 'd4');
  assert.ok(!data.current.some((doc) => doc.id === 'd4'));
  const frames = framesIn(beat);
  const reach = frames.map(([, drawn]) => drawn.segments.find((segment) => segment.color === COLOR.red && segment.alpha > 0 && near(segment.from[0], LX + LW) && near(segment.from[1], chipY(d4)))).filter(Boolean).map((segment) => segment.to[0]);
  rising(reach, 'the sweep');
  assert.ok(distinct(reach) >= 5 && near(reach[reach.length - 1], LX + LW + 54, 1e-9), 'the sweep reaches the gap');
  comesIn(ys(frames, (item) => item.text === 'not in the export: delete' && near(item.x, LX + 140)), chipY(d4) + 4, 'the deletion label', true);
  closing(frames, { kind: 'chip', side: 'previous', index: d4 }, COLOR.red, 'the hash of d4');
});

test('the plan items drop in one after another, and then rings mark the two equal hashes: d4 in red, then d6 in amber', () => {
  const frames = framesIn(beatsOf('outro')[0]);
  const firsts = itemsComeIn(frames, ['embed 2', 'delete 1', 'skip 3', '60% of the embeddings saved']);
  assert.equal(trace.previous.d4, trace.manifest.d6, 'd4 and d6 carry the same hash');
  const red = closing(frames, { kind: 'chip', side: 'previous', index: d4 }, COLOR.red, "d4's hash");
  const amber = closing(frames, { kind: 'chip', side: 'current', index: d6 }, COLOR.amber, "d6's hash");
  assert.ok(Math.max(...firsts) < red && red < amber, 'the items, then d4, then d6');
});

test('the practice intro rings what is about to become one move: the new badge of d6, then the deletion of d4', () => {
  const frames = framesIn(beatsOf('practice-intro')[0]);
  const [, first] = frames[0];
  assert.ok(first.texts.some((item) => item.text === 'new: embed') && first.texts.some((item) => item.text === 'not in the export: delete'));
  const badge = closing(frames, { kind: 'badge', side: 'current', index: d6 }, COLOR.amber, "d6's new badge");
  const label = closing(frames, { kind: 'label', side: 'previous', index: d4 }, COLOR.red, "d4's deletion");
  assert.ok(badge < label, 'the badge, then the deletion');
});

test('in the practice the dashed green link grows along its curve from d4\'s hash to d6\'s, "same hash" drops in, the move replaces the deletion and the new badge, and the plan items drop in again', () => {
  const [beat] = beatsOf('practice');
  const frames = framesIn(beat);
  const full = moveCurve({ from: d4, to: d6 });
  const point = (t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * full[0][k] + 3 * u * u * t * full[1][k] + 3 * u * t * t * full[2][k] + t * t * t * full[3][k]); };
  const tOfX = (x) => { let lo = 0, hi = 1; for (let k = 0; k < 60; k += 1) { const mid = (lo + hi) / 2; if (point(mid)[0] < x) lo = mid; else hi = mid; } return (lo + hi) / 2; };
  const curves = frames.map(([, drawn]) => drawn.curves.find((curve) => curve.color === COLOR.green && curve.alpha > 0 && near(curve.from[0], full[0][0]) && near(curve.from[1], full[0][1]))).filter(Boolean);
  const ends = curves.map((curve) => curve.to[0]);
  rising(ends, 'the link');
  assert.ok(distinct(ends) >= 5 && ends[0] < full[0][0] + 0.2 * (full[3][0] - full[0][0]), 'the link is seen growing from d4');
  for (const curve of curves) assert.ok(near(curve.to[1], point(tOfX(curve.to[0]))[1], 1e-6), 'the link grows along its own curve');
  const last = curves[curves.length - 1];
  assert.deepEqual([last.c1, last.c2, last.to], [full[1], full[2], full[3]], 'the link ends as the whole curve');
  comesIn(ys(frames, (item) => item.text === 'same hash' && near(item.x, BADGE_X)), rowTop(Math.max(d4, d6)) + ROW_H + 6, '"same hash"');
  comesIn(ys(frames, (item) => item.text === 'moved from d4: keep' && near(item.x, BADGE_X)), rowTop(d6) + 15, 'the move badge');
  comesIn(ys(frames, (item) => item.text === 'moved: vectors kept' && near(item.x, LX + 140)), chipY(d4) + 4, 'the move label', true);
  comesIn(ys(frames, (item) => item.text === 'the plan, with moves detected' && near(item.x, LX + 12)), PLAN_Y + 20, 'the plan title');
  itemsComeIn(frames, ['embed 1', 'moved 1', 'delete 0', 'skip 3', '80% of the embeddings saved']);
  const keepOld = closing(frames, { kind: 'chip', side: 'previous', index: d4 }, COLOR.green, "d4's hash");
  const keepNew = closing(frames, { kind: 'chip', side: 'current', index: d6 }, COLOR.green, "d6's hash");
  assert.ok(keepOld < keepNew, 'd4, then d6');
});

test('every step ends on its own picture: no ring, every row, hash, badge, label, line and plan item in place', () => {
  const tops = data.current.map((doc, index) => rowTop(index));
  const rests = new Map([
    [28, [34, 54]],
    [LX, [ROW_Y - 10]], [RX, [ROW_Y - 10]],
    [LX + 10, tops.map((y) => y + 17)], [RX + 10, tops.map((y) => y + 17)],
    [LX + 40, tops.map((y) => y + 17)], [RX + 40, tops.map((y) => y + 17)],
    [LX + 16, tops.map((y) => y + 37)], [RX + 16, tops.map((y) => y + 37)],
    [BADGE_X, [...tops.map((y) => y + 15), rowTop(Math.max(d4, d6)) + ROW_H + 6]],
    [LX + 140, tops.map((y, index) => chipY(index) + 4)],
    [LX + LW + 10, [ROW_Y + data.previous.length * ROW_H]],
    [LX + 12, [PLAN_Y + 20, PLAN_Y + 48]],
  ]);
  for (const beat of timeline.beats) {
    const drawn = endOf(beat);
    const { scene } = drawn;
    assert.equal(drawn.paths.filter((item) => isRing(item, scene)).length, 0, `no ring at the end of ${beat.kind}`);
    for (const item of drawn.texts) {
      const allowed = [...rests].find(([x]) => near(item.x, x, 1e-6));
      if (allowed) assert.ok(allowed[1].some((y) => near(item.y, y, 1e-9)), `"${item.text}" in place at the end of ${beat.kind}`);
      else assert.ok(near(item.y, PLAN_Y + 48, 1e-9), `"${item.text}", a plan item, in place at the end of ${beat.kind}`);
    }
    for (const item of drawn.paths.filter((path) => path.kind === 'fill')) {
      const h = item.box[3] - item.box[1];
      if (near(h, ROW_H - 8)) assert.ok(tops.some((y) => near(item.box[1], y, 1e-9)), `a row in place at the end of ${beat.kind}`);
      if (near(h, CHIP_H)) assert.ok(tops.some((y) => near(item.box[1], y + 24, 1e-9) || near(item.box[1], y + 2, 1e-9)), `a hash or a badge in place at the end of ${beat.kind}`);
    }
    if (scene.link) assert.equal(scene.link.progress, 1, `the line has arrived by the end of ${beat.kind}`);
    for (const move of scene.moveLinks) {
      assert.equal(move.grow, 1);
      const curve = drawn.curves.find((item) => item.color === COLOR.green);
      assert.deepEqual([curve.from, curve.c1, curve.c2, curve.to], moveCurve(move), 'the practice link is whole');
    }
  }
});

// After each rest the figure plays another night's export. Each must replay
// what the Python functions do, its captions must state its own hashes,
// decisions and plans, its practice must turn only a real move into one, and
// none of its lines may run through words.
const alternateTraces = read('../scenarios/incremental-ingest-by-content-hash/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/incremental-ingest-by-content-hash/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const FURTHER = [
  { says: ['d4: hash 6de89afed8ac differs from the manifest\'s 5e8f01f013fb: changed, re-embed. Running plan: embed 2, skip 2.',
    'd6: hash be9f3f0d0234, and the manifest has no d6: new, embed. Running plan: embed 3, skip 2.',
    'plan: embed 3 (d2, d4, d6), delete 1 (d5), skip 2 (d1, d3): 2 of 5 embeddings saved, 40 percent. Look at d6 and d5: the same hash.',
    'With moves detected: d5 -> d6, so nothing is deleted and nothing is embedded for it. embed 2 (d2, d4), moved 1 (d5 -> d6), delete 0 (none), skip 2 (d1, d3): 60 percent saved.'],
  never: ['no move found'], d6: 'moved', d5: 'moved', plan: { embed: 2, moved: 1, delete: 0, skip: 2, saved_percent: 60 } },
  { says: ['d3: hash 3574aa6995c0 differs from the manifest\'s 36d8c138f180: changed, re-embed. Running plan: embed 1, skip 2.',
    'd5 is in the manifest but not in tonight\'s export: deleted; its vectors leave the index. Running plan: embed 2, delete 1, skip 3.',
    'plan: embed 2 (d3, d6), delete 1 (d5), skip 3 (d1, d2, d4): 3 of 5 embeddings saved, 60 percent.',
    'With moves detected: no move found, since no new id carries a deleted document\'s hash. embed 2 (d3, d6), moved 0 (none), delete 1 (d5), skip 3 (d1, d2, d4): 60 percent saved.'],
  never: ['the same hash', 'so nothing is deleted'], d6: 'new', d5: 'deleted', plan: { embed: 2, moved: 0, delete: 1, skip: 3, saved_percent: 60 } },
];

test('the further inputs replay what the Python functions do, and their captions state their own hashes, decisions and plans', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].says) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    for (const phrase of [...FURTHER[index].never, '37182e256ecf', 'd4 -> d6']) assert.ok(!captions.includes(phrase), `input ${index + 2} never says ${phrase}`);
  });
});

test('the no-move caption gives its reason, and only where the practice finds no move', () => {
  const none = { ...data, current: data.current.filter((doc) => doc.id !== 'd6') };
  const noMove = buildTimeline(buildTrace(none), none).beats.find((beat) => beat.kind === 'practice').caption;
  assert.ok(noMove.startsWith('With moves detected: no move found, since no new id carries a deleted document\'s hash. embed 1 (d2), moved 0 (none), delete 1 (d4)'), noMove);
  assert.ok(timeline.beats.find((beat) => beat.kind === 'practice').caption.startsWith('With moves detected: d4 -> d6, so nothing is deleted'));
});

test('each further input decides its rows in order and ends with the practice plan: a move only where a new id carries a deleted hash', () => {
  alternates.forEach((alt, number) => {
    const decidedBeats = alt.timeline.beats.filter((beat) => beat.kind === 'doc' || beat.kind === 'deleted');
    assert.deepEqual(decidedBeats.map((beat) => [beat.row.id, beat.row.decision]), alt.trace.rows.map((row) => [row.id, row.decision]));
    decidedBeats.forEach((beat, k) => {
      const scene = sceneAt(alt.timeline, alt.trace, alt.data, beat.start + beat.duration - 1e-6);
      const decided = scene.currentRows.filter((row) => row.decision).map((row) => [row.id, row.decision]);
      assert.deepEqual(decided, alt.trace.rows.slice(0, k + 1).filter((row) => row.decision !== 'deleted').map((row) => [row.id, row.decision]), `input ${number + 2}, ${beat.row.id}`);
    });
    const end = sceneAt(alt.timeline, alt.trace, alt.data, alt.timeline.duration);
    const want = FURTHER[number];
    assert.equal(end.currentRows.find((row) => row.id === 'd6').decision, want.d6);
    assert.equal(end.previousRows.find((row) => row.id === 'd5').state, want.d5);
    for (const [key, value] of Object.entries(want.plan)) assert.equal(end.plan[key], value, `input ${number + 2}: ${key}`);
    assert.equal(end.moveLinks.length, want.plan.moved);
    for (const move of end.moveLinks) assert.equal(Math.max(move.from, move.to), alt.data.current.length - 1, '"same hash" sits under the last row, clear of every badge');
    assert.equal(drawnAt(alt.timeline.duration, alt).texts.some((item) => item.text === 'same hash'), want.plan.moved > 0);
  });
});

test('no line in a further input runs through words: each kept document keeps its row, so its line runs level to its own hash, the new line points at "no such id", and the move link stays in the gap', () => {
  const sizeOf = (font) => Number(/(\d+(?:\.\d+)?)px/.exec(font)[1]);
  const textBox = (item) => {      // 0.6 em a character, as wide as the text audit measures
    const size = sizeOf(item.font); const w = item.text.length * size * 0.6;
    const left = item.align === 'center' ? item.x - w / 2 : item.x;
    return [left, item.y - 0.8 * size, left + w, item.y + 0.2 * size];
  };
  const at = (p, q, s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
  const bezier = ({ from, c1, c2, to }, s) => { const a = at(from, c1, s), b = at(c1, c2, s), c = at(c2, to, s), d = at(a, b, s), e = at(b, c, s); return at(d, e, s); };
  alternates.forEach((alt, number) => {
    let lines = 0;
    for (let t = 0; t <= alt.timeline.duration; t += 0.05) {
      const drawn = drawnAt(t, alt);
      const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim());
      const drawnLines = [...drawn.segments.filter((s) => s.alpha > 0).map((s) => ({ ends: [s.from, s.to], points: Array.from({ length: 201 }, (_, k) => at(s.from, s.to, k / 200)) })),
        ...drawn.curves.filter((c) => c.alpha > 0).map((c) => ({ ends: [c.from, c.to], points: Array.from({ length: 201 }, (_, k) => bezier(c, k / 200)) }))];
      lines += drawnLines.length;
      for (const line of drawnLines) for (const item of texts) {
        const [x0, y0, x1, y1] = textBox(item);
        if (!line.points.some(([x, y]) => x > x0 + 0.5 && x < x1 - 0.5 && y > y0 + 0.5 && y < y1 - 0.5)) continue;
        const ownHash = item.text.startsWith('sha256 ') && line.ends.some(([, y]) => near(item.y, y + 4, 1e-6));
        assert.ok(ownHash || item.text === 'no such id', `input ${number + 2} at ${t.toFixed(2)} s: a line runs through "${item.text}"`);
      }
    }
    assert.ok(lines > 100, `input ${number + 2} draws its lines`);
  });
});

test('each further input: every step ends on its own picture, with no ring left and every line arrived', () => {
  alternates.forEach((alt, number) => {
    for (const beat of alt.timeline.beats) {
      const drawn = drawnAt(beat.start + beat.duration - 1e-6, alt);
      assert.equal(drawn.paths.filter((item) => isRing(item, drawn.scene)).length, 0, `input ${number + 2}: no ring at the end of ${beat.kind}`);
      if (drawn.scene.link) assert.equal(drawn.scene.link.progress, 1);
      for (const move of drawn.scene.moveLinks) assert.equal(move.grow, 1);
    }
    let decided = 0;
    for (let t = 0; t <= alt.timeline.duration; t += 0.25) {
      const scene = sceneAt(alt.timeline, alt.trace, alt.data, t);
      const now = scene.currentRows.filter((row) => row.decision).length + scene.previousRows.filter((row) => row.state === 'deleted' || row.state === 'moved').length;
      assert.ok(now >= decided, `input ${number + 2}: decisions only accumulate (${t} s)`);
      decided = now;
      assert.ok(scene.caption.length > 20);
    }
  });
});
