// The lesson's animation, without a DOM: the same build_manifest and
// plan_ingest as solution.py (and practice_answer.py with moves detected), run
// on the same documents (python/fixtures/documents.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for any
// moment. The browser model does not compute SHA-256 itself: the fixture
// carries the real hex digest of every text, and a Python test pins each one to
// content_hash. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture cannot
// drift from the code.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;              // one animation tick; the motion preference stretches it

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const short = (hash) => (hash === null ? '(none)' : hash.slice(0, 12));

// build_manifest from solution.py, reading the recorded digest of each text.
export function buildManifest(docs) {
  const manifest = {};
  for (const doc of docs) {
    if (has(manifest, doc.id)) throw new Error(`duplicate document id '${doc.id}'`);
    manifest[doc.id] = doc.sha256;
  }
  return manifest;
}

// plan_ingest from solution.py; with detectMoves it is practice_answer.py.
export function planIngest(previous, docs, detectMoves = false) {
  const manifest = buildManifest(docs);
  const deleted = Object.keys(previous).filter((id) => !has(manifest, id)).sort();
  const movedFrom = new Map();
  if (detectMoves) for (const oldId of deleted) movedFrom.set(previous[oldId], oldId);
  const rows = [];
  for (const docId of Object.keys(manifest)) {
    const current = manifest[docId];
    if (has(previous, docId) && previous[docId] === current) {
      rows.push({ id: docId, decision: 'unchanged', previous: current, current });
    } else if (has(previous, docId)) {
      rows.push({ id: docId, decision: 'changed', previous: previous[docId], current });
    } else if (movedFrom.has(current)) {
      const oldId = movedFrom.get(current);
      rows.push({ id: docId, decision: 'moved', previous: current, current, from: oldId });
      deleted.splice(deleted.indexOf(oldId), 1);
    } else {
      rows.push({ id: docId, decision: 'new', previous: null, current });
    }
  }
  for (const oldId of deleted) rows.push({ id: oldId, decision: 'deleted', previous: previous[oldId], current: null });
  return { rows, manifest };
}

const idsWith = (rows, decision) => rows.filter((row) => row.decision === decision).map((row) => row.id);

export function buildTrace(data) {
  const previous = buildManifest(data.previous);
  const worked = planIngest(previous, data.current, false);
  const embed = [...idsWith(worked.rows, 'changed'), ...idsWith(worked.rows, 'new')];
  const deleted = idsWith(worked.rows, 'deleted');
  const skip = idsWith(worked.rows, 'unchanged');
  const practice = planIngest(previous, data.current, true);
  const moved = idsWith(practice.rows, 'moved');
  const pEmbed = [...idsWith(practice.rows, 'changed'), ...idsWith(practice.rows, 'new')];
  const pDeleted = idsWith(practice.rows, 'deleted');
  const pSkip = idsWith(practice.rows, 'unchanged');
  const total = data.current.length;
  return {
    previous,
    rows: worked.rows,
    manifest: worked.manifest,
    plan: { embed, delete: deleted, skip },
    counts: { embed: embed.length, delete: deleted.length, skip: skip.length, total, saved_percent: Math.floor((100 * skip.length) / total) },
    practice: {
      rows: practice.rows,
      moved,
      plan: { embed: pEmbed, delete: pDeleted, skip: pSkip },
      counts: { embed: pEmbed.length, moved: moved.length, delete: pDeleted.length, skip: pSkip.length,
        saved_percent: Math.floor((100 * (pSkip.length + moved.length)) / total) },
    },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. Each document gets a hash, a
// glide to its manifest row, and a decision, with the rest of the beat to read
// the caption; the whole run is about half a minute.
const INTRO = 3.0;
const INTRO_LATE_AT = 1.5;      // when the "what shipped" caption appears
const DOC_BEAT = 2.8;
const DELETED_BEAT = 2.8;
const OUTRO = 2.5;
const PRACTICE_INTRO = 1.0;
const PRACTICE = 3.0;
const HASH_AT = 0.1, HASH = 0.5;    // sub-phases inside a document beat
const GLIDE_AT = 0.6, GLIDE = 0.8;
const BADGE_AT = 1.4, BADGE = 0.5;

const list = (ids) => (ids.length ? ids.join(', ') : 'none');

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const n = data.previous.length;
  const m = data.current.length;
  beats.push({ kind: 'intro', start: t, duration: INTRO,
    caption: `${n} documents in the previous run's manifest, each with the SHA-256 hash of its text, and ${m} documents in tonight's export. The hashes decide what is embedded again.`,
    captionLate: `What shipped: every document re-embedded every night. ${m} embeddings on an export of ${m}, whether or not anything changed.` });
  t += INTRO;
  const running = { embed: 0, delete: 0, skip: 0 };
  trace.rows.forEach((row, index) => {
    if (row.decision === 'unchanged') running.skip += 1;
    else if (row.decision === 'deleted') running.delete += 1;
    else running.embed += 1;
    let caption;
    if (row.decision === 'unchanged') caption = `${row.id}: hash ${short(row.current)} equals the manifest's ${short(row.previous)}: unchanged, skipped. Running plan: embed ${running.embed}, skip ${running.skip}.`;
    else if (row.decision === 'changed') caption = `${row.id}: hash ${short(row.current)} differs from the manifest's ${short(row.previous)}: changed, re-embed. Running plan: embed ${running.embed}, skip ${running.skip}.`;
    else if (row.decision === 'new') caption = `${row.id}: hash ${short(row.current)}, and the manifest has no ${row.id}: new, embed. Running plan: embed ${running.embed}, skip ${running.skip}.`;
    else caption = `${row.id} is in the manifest but not in tonight's export: deleted; its vectors leave the index. Running plan: embed ${running.embed}, delete ${running.delete}, skip ${running.skip}.`;
    beats.push({ kind: row.decision === 'deleted' ? 'deleted' : 'doc', start: t, duration: row.decision === 'deleted' ? DELETED_BEAT : DOC_BEAT, row, index, caption });
    t += row.decision === 'deleted' ? DELETED_BEAT : DOC_BEAT;
  });
  const c = trace.counts;
  const twin = trace.rows.find((row) => row.decision === 'new' && trace.rows.some((other) => other.decision === 'deleted' && other.previous === row.current));
  const twinOld = twin ? trace.rows.find((other) => other.decision === 'deleted' && other.previous === twin.current) : null;
  beats.push({ kind: 'outro', start: t, duration: OUTRO,
    caption: `plan: embed ${c.embed} (${list(trace.plan.embed)}), delete ${c.delete} (${list(trace.plan.delete)}), skip ${c.skip} (${list(trace.plan.skip)}): ${c.skip} of ${c.total} embeddings saved, ${c.saved_percent} percent.${twin ? ` Look at ${twin.id} and ${twinOld.id}: the same hash.` : ''}` });
  t += OUTRO;
  beats.push({ kind: 'practice-intro', start: t, duration: PRACTICE_INTRO,
    caption: 'Practice variation: a new id whose hash equals a deleted document\'s hash is a move, not a new document.' });
  t += PRACTICE_INTRO;
  const p = trace.practice;
  const moves = p.rows.filter((row) => row.decision === 'moved').map((row) => `${row.from} -> ${row.id}`);
  beats.push({ kind: 'practice', start: t, duration: PRACTICE,
    caption: `With moves detected: ${moves.length ? `${moves.join(', ')}, so nothing is deleted and nothing is embedded for it` : 'no move found, since no new id carries a deleted document\'s hash'}. embed ${p.counts.embed} (${list(p.plan.embed)}), moved ${p.counts.moved} (${list(moves)}), delete ${p.counts.delete} (${list(p.plan.delete)}), skip ${p.counts.skip} (${list(p.plan.skip)}): ${p.counts.saved_percent} percent saved.` });
  t += PRACTICE;
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const easeInOut = ease;

// How the figure moves: the manifest rows and then the export rows drop in, the shipped line drops in, and an amber
// ring passes over every export row, each of which was embedded again. In each document beat the hash rises in under
// its text, the line glides as before, and as it arrives a ring closes on the manifest hash it was compared with
// (green where equal, blue where not; for an id with no row, amber on "no such id") while the decision badge drops
// in. In the d4 beat the deletion label rises in under a red ring on its hash. The plan's items drop in one after
// another while rings mark the two equal hashes, the practice intro rings the new badge and the deletion that become
// one move, and in the practice the link grows along its curve, "same hash" drops in, the move badge and label come
// in, and the plan's items drop in again.
export const DROP = 8, CLOSE_IN = 6;
export const SETTLE = 0.4, RING_CLOSE = 0.3, RING_FADE = 0.4;
export const EXPORT_RING_AT = 1.7, EXPORT_RING_EACH = 0.12, EXPORT_RING_GONE_AT = 2.5;
export const MATCH_RING_AT = GLIDE_AT + GLIDE, MATCH_RING_GONE_AT = 2.2;
export const ITEMS_AT = 0.2, ITEMS_EACH = 0.15;
export const TWIN_AT = 1.1, TWIN_GAP = 0.25, TWIN_GONE_AT = 2.0;
export const SWAP_AT = 0.05, SWAP_GAP = 0.15, SWAP_GONE_AT = 0.6, SWAP_FADE = 0.3;
export const SWITCH_AT = 0.7;          // when the practice blend passes one half: ramp(local, 0.3, 0.8) >= 0.5
export const SAME_AT = 1.1;            // when the practice link is whole
export const KEEP_AT = 1.1, KEEP_GAP = 0.2, KEEP_GONE_AT = 2.2;

// The drawable state at `elapsed` seconds: both columns, the connector in
// flight, the decision badges, the plan panel, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const kinds = timeline.beats.map((b) => b.kind);
  const outroBeat = kinds.indexOf('outro');
  const practiceBeat = kinds.indexOf('practice');
  const inPractice = beatIndex >= practiceBeat;
  const practiceAlpha = beat.kind === 'practice' ? ramp(local, 0.3, 0.8) : (inPractice ? 1 : 0);
  const prevIndex = (id) => data.previous.findIndex((doc) => doc.id === id);
  const curIndex = (id) => data.current.findIndex((doc) => doc.id === id);
  const practiceRowFor = (id) => trace.practice.rows.find((row) => row.id === id);

  // Which rows are already decided: every beat before this one, plus this
  // one once its badge has appeared.
  const decided = new Map();
  timeline.beats.forEach((b, index) => {
    if ((b.kind !== 'doc' && b.kind !== 'deleted') || index > beatIndex) return;
    const done = index < beatIndex || local >= BADGE_AT;
    decided.set(b.row.id, { row: b.row, done, badgeAlpha: index < beatIndex ? 1 : ramp(local, BADGE_AT, BADGE) });
  });

  const previousRows = data.previous.map((doc, index) => {
    const entry = decided.get(doc.id);
    let state = 'idle';
    if (entry && entry.done) {
      if (entry.row.decision === 'unchanged') state = 'match';
      else if (entry.row.decision === 'changed') state = 'differs';
      else if (entry.row.decision === 'deleted') state = 'deleted';
    }
    if (inPractice && practiceAlpha >= 0.5 && trace.practice.rows.some((row) => row.decision === 'moved' && row.from === doc.id)) state = 'moved';
    const alpha = beat.kind === 'intro' ? ramp(local, 0.1 + index * 0.12, 0.4) : 1;
    // The deletion label rises in when d4 is decided, and the move label when the practice turns it into a move.
    let labelIn = 1;
    if (beat.kind === 'deleted' && beat.row.id === doc.id) labelIn = ramp(local, BADGE_AT, SETTLE);
    if (beat.kind === 'practice' && state === 'moved') labelIn = ramp(local, SWITCH_AT, SETTLE);
    return { id: doc.id, text: doc.text, hash: doc.sha256, state, alpha, index, labelIn };
  });

  const currentRows = data.current.map((doc, index) => {
    const entry = decided.get(doc.id);
    const isCurrentBeat = (beat.kind === 'doc') && beat.row.id === doc.id;
    let hashAlpha = 0;
    if (entry || isCurrentBeat) hashAlpha = isCurrentBeat ? ramp(local, HASH_AT, HASH) : 1;
    let decision = entry && entry.done ? entry.row.decision : null;
    let fromId = null;
    const practiceRow = practiceRowFor(doc.id);
    if (inPractice && practiceAlpha >= 0.5 && practiceRow && practiceRow.decision === 'moved') { decision = 'moved'; fromId = practiceRow.from; }
    const alpha = beat.kind === 'intro' ? ramp(local, 0.9 + index * 0.12, 0.4) : 1;
    const switchIn = beat.kind === 'practice' && decision === 'moved' ? ramp(local, SWITCH_AT, SETTLE) : 1;
    return { id: doc.id, text: doc.text, hash: doc.sha256, hashAlpha, decision, badgeAlpha: entry ? entry.badgeAlpha : 0, fromId, alpha, index, switchIn };
  });

  let link = null;
  if (beat.kind === 'doc') {
    const progress = easeInOut(ramp(local, GLIDE_AT, GLIDE));
    const target = prevIndex(beat.row.id);
    link = { from: curIndex(beat.row.id), to: target, progress, decision: beat.row.decision, alpha: progress > 0 ? 1 : 0 };
  } else if (beat.kind === 'deleted') {
    link = { from: -1, to: prevIndex(beat.row.id), progress: easeInOut(ramp(local, GLIDE_AT, GLIDE)), decision: 'deleted', alpha: 1 };
  }
  const moveLinks = inPractice ? trace.practice.rows.filter((row) => row.decision === 'moved').map((row) => ({ from: prevIndex(row.from), to: curIndex(row.id), alpha: practiceAlpha,
    grow: easeInOut(practiceAlpha), sameIn: beat.kind === 'practice' ? ramp(local, SAME_AT, SETTLE) : 1 })) : [];

  const planAlpha = beat.kind === 'outro' ? ramp(local, 0.2, 0.6) : (beatIndex > outroBeat ? 1 : 0);
  const counts = inPractice && practiceAlpha >= 0.5 ? { ...trace.practice.counts, practice: true } : { ...trace.counts, moved: 0, practice: false };
  const shippedAlpha = beat.kind === 'intro' ? ramp(local, INTRO_LATE_AT, 0.5) : 0.6;
  const caption = beat.kind === 'intro' && local >= INTRO_LATE_AT ? beat.captionLate : beat.caption;

  // The plan's items drop in one after another when the outro fills the panel, and again when the practice changes it.
  let itemsIn = Array.from({ length: counts.practice ? 5 : 4 }, () => 1);
  let titleIn = 1;
  if (beat.kind === 'outro') itemsIn = itemsIn.map((one, k) => ramp(local, ITEMS_AT + k * ITEMS_EACH, SETTLE));
  else if (beat.kind === 'practice' && counts.practice) {
    itemsIn = itemsIn.map((one, k) => ramp(local, SWITCH_AT + k * ITEMS_EACH, SETTLE));
    titleIn = ramp(local, SWITCH_AT, SETTLE);
  }
  const shippedIn = beat.kind === 'intro' ? ramp(local, INTRO_LATE_AT, 0.5) : 1;

  // The rings, each closing in and fading before its step ends.
  const rings = [];
  const ring = (kind, side, index, color, at, goneAt, fade = RING_FADE) => rings.push({ kind, side, index, color, close: ramp(local, at, RING_CLOSE), gone: ramp(local, goneAt, fade) });
  const moves = trace.practice.rows.filter((row) => row.decision === 'moved');
  if (beat.kind === 'intro') data.current.forEach((doc, index) => ring('row', 'current', index, 'amber', EXPORT_RING_AT + index * EXPORT_RING_EACH, EXPORT_RING_GONE_AT));
  else if (beat.kind === 'doc' && beat.row.decision === 'new') ring('nosuch', 'gap', 0, 'amber', MATCH_RING_AT, MATCH_RING_GONE_AT);
  else if (beat.kind === 'doc') ring('chip', 'previous', prevIndex(beat.row.id), beat.row.decision === 'unchanged' ? 'green' : 'blue', MATCH_RING_AT, MATCH_RING_GONE_AT);
  else if (beat.kind === 'deleted') ring('chip', 'previous', prevIndex(beat.row.id), 'red', MATCH_RING_AT, MATCH_RING_GONE_AT);
  else if (beat.kind === 'outro') {
    moves.forEach((row) => { ring('chip', 'previous', prevIndex(row.from), 'red', TWIN_AT, TWIN_GONE_AT); ring('chip', 'current', curIndex(row.id), 'amber', TWIN_AT + TWIN_GAP, TWIN_GONE_AT); });
  } else if (beat.kind === 'practice-intro') {
    moves.forEach((row) => { ring('badge', 'current', curIndex(row.id), 'amber', SWAP_AT, SWAP_GONE_AT, SWAP_FADE); ring('label', 'previous', prevIndex(row.from), 'red', SWAP_AT + SWAP_GAP, SWAP_GONE_AT, SWAP_FADE); });
  } else if (beat.kind === 'practice') {
    moves.forEach((row) => { ring('chip', 'previous', prevIndex(row.from), 'green', KEEP_AT, KEEP_GONE_AT); ring('chip', 'current', curIndex(row.id), 'green', KEEP_AT + KEEP_GAP, KEEP_GONE_AT); });
  }
  return { t, beatIndex, beat: beat.kind, caption, previousRows, currentRows, link, moveLinks, plan: { ...counts, alpha: planAlpha, itemsIn, titleIn }, shippedAlpha, shippedIn, rings, finished: t >= timeline.duration };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', PANEL = '#1e2740', LINE = '#232c40', BG = '#0d1119';
const BLUE = '#5da2ff', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e06767';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LX = 36, LW = 360;                 // the previous manifest column
const RX = 504, RW = 360;                // the current export column
const ROW_Y = 92, ROW_H = 56;            // five rows in each column
const PLAN_Y = 392, PLAN_H = 74;         // the plan panel along the bottom
const CHIP_H = 18;

const COLOR_FOR = { unchanged: GREEN, changed: BLUE, new: AMBER, deleted: RED, moved: GREEN };
const LABEL_FOR = { unchanged: 'unchanged: skip', changed: 'changed: embed', new: 'new: embed', deleted: 'deleted: remove', moved: 'moved: keep' };
export const COLOR = { ink: INK, dim: DIM, panel: PANEL, line: LINE, bg: BG, blue: BLUE, green: GREEN, amber: AMBER, red: RED };
export { LX, LW, RX, RW, ROW_Y, ROW_H, PLAN_Y, CHIP_H };
const COLORS = { red: RED, green: GREEN, blue: BLUE, amber: AMBER };
const fall = (value) => DROP * (1 - ease(value));
export const rowTop = (index) => ROW_Y + index * ROW_H;
export const chipY = (index) => ROW_Y + index * ROW_H + 24 + CHIP_H / 2;
export const badgeLabel = (row) => (row.decision === 'moved' ? `moved from ${row.fromId}: keep` : LABEL_FOR[row.decision]);
export const labelFor = (row) => (row.state === 'deleted' ? 'not in the export: delete' : 'moved: vectors kept');
// The decision badge between the columns: its box, sized to its label.
export function badgeBox(ctx, row) {
  ctx.font = `10.5px ${MONO}`;
  const width = ctx.measureText ? Math.max(84, ctx.measureText(badgeLabel(row)).width + 14) : 110;
  return [(LX + LW + RX) / 2 - width / 2, rowTop(row.index) + 2, width, 18];
}
// The practice link, from the deleted document's hash to the hash of the id it moved to.
export const moveCurve = (move) => [[LX + LW, chipY(move.from)], [LX + LW + 50, chipY(move.from)], [RX - 50, chipY(move.to)], [RX, chipY(move.to)]];
// The first part of a cubic curve, up to t (de Casteljau): the same curve, cut short.
export function curvePart([p0, p1, p2, p3], t) {
  const mix = (a, b) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const a = mix(p0, p1), b = mix(p1, p2), c = mix(p2, p3);
  const d = mix(a, b), e = mix(b, c);
  return [p0, a, d, mix(d, e)];
}
// The box a ring closes in on, three pixels outside what it marks: an export row, a hash, a badge, or a line of words.
export function ringBox(ctx, scene, ring) {
  const measure = (text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText?.(text)?.width ?? text.length * 10.5 * 0.6; };
  if (ring.kind === 'row') return [RX - 3, rowTop(ring.index) - 3, RW + 6, ROW_H - 8 + 6];
  if (ring.kind === 'chip') return [(ring.side === 'previous' ? LX : RX) + 7, rowTop(ring.index) + 21, 118 + 6, CHIP_H + 6];
  if (ring.kind === 'badge') { const [x, y, w, h] = badgeBox(ctx, scene.currentRows[ring.index]); return [x - 3, y - 3, w + 6, h + 6]; }
  if (ring.kind === 'nosuch') return [LX + LW + 6, ROW_Y + scene.previousRows.length * ROW_H - 11, measure('no such id') + 8, 17];
  return [LX + 136, chipY(ring.index) + 4 - 11, measure(labelFor(scene.previousRows[ring.index])) + 8, 17];
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, Math.max(0, w), h, r);
  else ctx.rect(x, y, Math.max(0, w), h);
}

function snippet(text, max) {
  return text.length <= max ? text : `${text.slice(0, max - 3)}...`;
}

function drawRow(ctx, x, width, rest, row, side, color) {
  const y = rest - fall(row.alpha);     // each row drops into place as it comes in
  ctx.save();
  ctx.globalAlpha = row.alpha;
  ctx.fillStyle = PANEL;
  rounded(ctx, x, y, width, ROW_H - 8, 6); ctx.fill();
  if (color) { ctx.strokeStyle = color; ctx.lineWidth = 1.5; rounded(ctx, x, y, width, ROW_H - 8, 6); ctx.stroke(); }
  ctx.font = `bold 12px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.fillText(row.id, x + 10, y + 17);
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText(snippet(row.text, 44), x + 40, y + 17);
  // The hash chip on the second line: the current column reveals it when hashed.
  const hashAlpha = side === 'previous' ? 1 : row.hashAlpha;
  if (hashAlpha > 0) {
    const rise = DROP * (1 - ease(hashAlpha));     // the hash rises in under the text
    ctx.globalAlpha = row.alpha * hashAlpha;
    ctx.fillStyle = BG;
    rounded(ctx, x + 10, y + 24 + rise, 118, CHIP_H, 4); ctx.fill();
    ctx.fillStyle = color || DIM;
    ctx.font = `11px ${MONO}`;
    ctx.fillText(`sha256 ${row.hash.slice(0, 12)}`, x + 16, y + 37 + rise);
  }
  ctx.restore();
}

export function drawScene(ctx, scene) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `13px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('plan tonight\'s ingest from content hashes: embed only what changed', 28, 34);
  if (scene.shippedAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = scene.shippedAlpha;
    ctx.fillStyle = AMBER;
    ctx.font = `11px ${MONO}`;
    ctx.fillText(`what shipped: re-embed all ${scene.currentRows.length}, every night`, 28, 54 - fall(scene.shippedIn));
    ctx.restore();
  }
  ctx.font = `11px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('previous manifest (saved by the last run)', LX, ROW_Y - 10);
  ctx.fillText('tonight\'s export', RX, ROW_Y - 10);

  const stateColor = { idle: null, match: GREEN, differs: BLUE, deleted: RED, moved: GREEN };
  scene.previousRows.forEach((row) => drawRow(ctx, LX, LW, ROW_Y + row.index * ROW_H, row, 'previous', stateColor[row.state]));
  scene.currentRows.forEach((row) => drawRow(ctx, RX, RW, ROW_Y + row.index * ROW_H, row, 'current', row.decision ? COLOR_FOR[row.decision] : null));

  // The connector in flight: from the current row's chip toward its manifest row
  // (or down to "no entry" for a new document), then the decision badge.
  if (scene.link && scene.link.alpha > 0 && scene.link.progress > 0) {
    const { link } = scene;
    ctx.save();
    ctx.strokeStyle = COLOR_FOR[link.decision];
    ctx.lineWidth = 2;
    if (link.decision === 'new' || link.decision === 'deleted') ctx.setLineDash([5, 4]);
    const x0 = link.from >= 0 ? RX + 10 : LX + LW;
    const y0 = link.from >= 0 ? chipY(link.from) : chipY(link.to);
    const x1 = (link.decision === 'new' || link.decision === 'deleted') ? LX + LW + 54 : LX + 128;   // new and deleted sweep into the gap
    const y1 = link.decision === 'new' ? ROW_Y + scene.previousRows.length * ROW_H - 4 : (link.decision === 'deleted' ? y0 : chipY(link.to));
    const x = x0 + (x1 - x0) * link.progress;
    const y = y0 + (y1 - y0) * link.progress;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
    ctx.setLineDash([]);
    if (link.decision === 'new' && link.progress >= 1) {
      ctx.fillStyle = AMBER;
      ctx.font = `10.5px ${MONO}`;
      ctx.fillText('no such id', LX + LW + 10, y1 + 4);
    }
    ctx.restore();
  }
  // The practice move link is drawn first so the badges (filled with the background) stay legible over it.
  for (const move of scene.moveLinks) {
    if (move.alpha <= 0) continue;
    ctx.save();
    ctx.globalAlpha = move.alpha;
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 4]);
    // The link grows along its curve from the deleted document's hash; once whole it is the exact curve.
    const curve = moveCurve(move);
    const [p0, c1, c2, p3] = move.grow >= 1 ? curve : curvePart(curve, move.grow);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p3[0], p3[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (move.sameIn > 0) {
      ctx.globalAlpha = move.alpha * move.sameIn;
      ctx.fillStyle = GREEN;
      ctx.font = `10.5px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('same hash', (LX + LW + RX) / 2, ROW_Y + Math.max(move.from, move.to) * ROW_H + ROW_H + 6 - fall(move.sameIn));   // under the lower row, clear of the badges
    }
    ctx.restore();
  }

  scene.currentRows.forEach((row) => {
    if (!row.decision || row.badgeAlpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = row.badgeAlpha * row.switchIn;
    const label = badgeLabel(row);
    // The badge drops in between the columns as the decision lands, and again when the practice turns it into a move.
    const [x, rest, width] = badgeBox(ctx, row);
    const y = rest - fall(Math.min(row.badgeAlpha, row.switchIn));
    ctx.fillStyle = BG;
    rounded(ctx, x, y, width, 18, 9); ctx.fill();
    ctx.strokeStyle = COLOR_FOR[row.decision];
    rounded(ctx, x, y, width, 18, 9); ctx.stroke();
    ctx.fillStyle = COLOR_FOR[row.decision];
    ctx.textAlign = 'center';
    ctx.fillText(label, x + width / 2, y + 13);
    ctx.restore();
  });
  scene.previousRows.forEach((row) => {
    if (row.state !== 'deleted' && row.state !== 'moved') return;
    ctx.save();
    ctx.globalAlpha = row.labelIn;
    ctx.fillStyle = row.state === 'deleted' ? RED : GREEN;
    ctx.font = `10.5px ${MONO}`;
    ctx.fillText(labelFor(row), LX + 140, chipY(row.index) + 4 + DROP * (1 - ease(row.labelIn)));   // it rises in beside the hash
    ctx.restore();
  });
  // The plan panel.
  ctx.fillStyle = PANEL;
  rounded(ctx, LX, PLAN_Y, RX + RW - LX, PLAN_H, 6); ctx.fill();
  ctx.strokeStyle = LINE;
  rounded(ctx, LX, PLAN_Y, RX + RW - LX, PLAN_H, 6); ctx.stroke();
  ctx.font = `11px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.globalAlpha = scene.plan.titleIn;
  ctx.fillText(scene.plan.practice ? 'the plan, with moves detected' : 'the plan: what tonight\'s job does', LX + 12, PLAN_Y + 20 - fall(scene.plan.titleIn));
  ctx.globalAlpha = 1;
  if (scene.plan.alpha > 0) {
    ctx.save();
    const items = [[`embed ${scene.plan.embed}`, BLUE], [`delete ${scene.plan.delete}`, RED], [`skip ${scene.plan.skip}`, GREEN]];
    if (scene.plan.practice) items.splice(1, 0, [`moved ${scene.plan.moved}`, GREEN]);
    items.push([`${scene.plan.saved_percent}% of the embeddings saved`, INK]);
    ctx.font = `12px ${MONO}`;
    let x = LX + 12;
    // The items drop in one after another.
    items.forEach(([label, color], k) => {
      const shown = scene.plan.itemsIn[k] ?? 1;
      ctx.globalAlpha = scene.plan.alpha * shown;
      ctx.fillStyle = color;
      ctx.fillText(label, x, PLAN_Y + 48 - fall(shown));
      x += (ctx.measureText ? ctx.measureText(label).width : label.length * 7.2) + 28;
    });
    ctx.restore();
  } else {
    ctx.fillStyle = DIM;
    ctx.fillText('deciding document by document', LX + 12, PLAN_Y + 48);
  }
  ctx.globalAlpha = 1;

  // The rings, drawn last so they sit over what they mark.
  for (const ring of scene.rings) {
    if (ring.close <= 0 || ring.gone >= 1) continue;
    const [x, y, w, h] = ringBox(ctx, scene, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.save();
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = COLORS[ring.color];
    ctx.lineWidth = 1.5;
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.rect(x - out, y - out, w + 2 * out, h + 2 * out); ctx.stroke();
    ctx.restore();
  }
}
