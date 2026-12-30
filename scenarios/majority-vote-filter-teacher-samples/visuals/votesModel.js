// The lesson's animation, without a DOM: the same normalization, tally, and
// decision as solution.py (and the tiers of practice_answer.py), run on the
// same samples (python/fixtures/samples.json), recorded as a trace, laid out
// on a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays a further batch
// (python/fixtures/alternate-inputs.json, traced in alternate-traces.json):
// every caption is worked out from the trace, and the decision column moves
// left only where a long tag would leave its ring no room at the edge.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const f2 = (x) => x.toFixed(2);

// normalize from solution.py.
export const normalize = (answer) => answer.trim().toLowerCase();

// Counter(...).most_common(): largest count first, ties in first-seen order.
export function tally(votes) {
  const counts = new Map();
  for (const vote of votes) {
    const key = normalize(vote);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);   // a stable sort keeps first-seen order among equals
}

// decide from solution.py.
export function decide(prompt, threshold) {
  if (!prompt.votes.length) throw new Error(`${prompt.id} has no samples`);
  const ranked = tally(prompt.votes);
  const [top, topCount] = ranked[0];
  const agreement = topCount / prompt.votes.length;
  if (ranked.length > 1 && ranked[1][1] === topCount) return { id: prompt.id, counts: ranked, action: 'dropped', reason: `tie at ${topCount}` };
  if (agreement < threshold) return { id: prompt.id, counts: ranked, action: 'dropped', reason: `agreement ${f2(agreement)} below ${f2(threshold)}` };
  return { id: prompt.id, counts: ranked, action: 'kept', label: top, agreement };
}

// tier_of from practice_answer.py.
export function tierOf(agreement, threshold) {
  if (agreement === 1.0) return 'gold';
  if (agreement >= threshold) return 'silver';
  return 'dropped';
}

export function filterSamples(samples, threshold) {
  if (threshold <= 0.5 || threshold > 1.0) throw new Error(`threshold must be above 0.5 (a majority) and at most 1.0, got ${threshold}`);
  return samples.map((prompt) => decide(prompt, threshold));
}

export function buildTrace(data) {
  const decisions = filterSamples(data.samples, data.threshold);
  const shipped = data.samples.map((prompt, index) => {
    const first = normalize(prompt.votes[0]);
    const decision = decisions[index];
    const status = decision.action === 'kept' && first === decision.label ? 'same' : (decision.action === 'kept' ? 'minority' : 'unsettled');
    return { id: prompt.id, first, status };
  });
  const tiers = decisions.map((decision) => ({ id: decision.id, tier: decision.action === 'kept' ? tierOf(decision.agreement, data.threshold) : 'dropped' }));
  return {
    threshold: data.threshold,
    prompts: data.samples.map((prompt, index) => ({
      id: prompt.id, votes: prompt.votes, normalized: prompt.votes.map(normalize),
      counts: decisions[index].counts.map(([answer, count]) => [answer, count]),
      action: decisions[index].action, label: decisions[index].label ?? null, agreement: decisions[index].agreement ?? null, reason: decisions[index].reason ?? null,
    })),
    kept: decisions.filter((d) => d.action === 'kept').length,
    shipped: { labels: shipped, wrong: shipped.filter((row) => row.status !== 'same').length },
    practice: { tiers, counts: { gold: tiers.filter((t) => t.tier === 'gold').length, silver: tiers.filter((t) => t.tier === 'silver').length, dropped: tiers.filter((t) => t.tier === 'dropped').length } },
  };
}

// ---------------------------------------------------------------- timeline

const INTRO = 2.5;
const INTRO_LATE_AT = 1.3;
const PROMPT_BEAT = 2.6;
const NORMALIZE_AT = 0.1, NORMALIZE = 0.4;
const FEED_AT = 0.6, FEED_EACH = 0.24;
const DECIDE_AT = 1.95, DECIDE = 0.4;
const SUMMARY = 2.5;
const SHIPPED = 3.0;
const OUTRO = 2.0;
const PRACTICE_INTRO = 1.0;
const PRACTICE = 3.5;

const listOf = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

// The first samples that shipped a wrong label, in prompt order, with the unsettled ones gathered where the first of
// them comes: each group is { status: 'unsettled', rows } or { status: 'minority', rows: [row] }. The captions join
// two groups at most.
function wrongGroups(trace) {
  const groups = [];
  for (const row of trace.shipped.labels.filter((label) => label.status !== 'same')) {
    const gathered = row.status === 'unsettled' && groups.find((group) => group.status === 'unsettled');
    if (gathered) gathered.rows.push(row); else groups.push({ status: row.status, rows: [row] });
  }
  if (groups.length > 2) throw new Error(`${groups.length} groups of wrong first samples: the captions join two at most`);
  return groups;
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const n = trace.prompts.length;
  const samplesEach = trace.prompts[0].votes.length;
  const needed = Math.ceil(trace.threshold * samplesEach);
  if (trace.prompts.some((prompt) => prompt.votes.length !== samplesEach)) throw new Error('every prompt needs the same number of samples: the intro states one');
  if (needed / samplesEach !== trace.threshold) throw new Error(`${needed} of ${samplesEach} is not the threshold ${trace.threshold}: the intro states them as one`);
  const groups = wrongGroups(trace);
  beats.push({ kind: 'intro', start: t, duration: INTRO,
    caption: `${n} prompts, ${samplesEach} teacher samples each, taken at a temperature above zero. The threshold: ${needed} of ${samplesEach} (${f2(trace.threshold)}) must agree on the normalized answer.`,
    captionLate: `What shipped: the first sample became the label. ${groups.map((group) => (group.status === 'unsettled' ? `${listOf(group.rows.map((row) => `${row.id}'s`))} samples never settled` : `${group.rows[0].id}'s first sample, ${group.rows[0].first}, was a minority answer`)).join(', and ')}: ${trace.shipped.wrong} of ${n} labels wrong or unsettled.` });
  t += INTRO;
  trace.prompts.forEach((prompt, index) => {
    const counts = prompt.counts.map(([answer, count]) => `${answer} ${count}`).join(', ');
    const respelled = prompt.votes.filter((vote, i) => vote !== prompt.normalized[i]);
    if (respelled.length && new Set(respelled.map(normalize)).size !== 1) throw new Error(`${prompt.id}: the respelled votes must normalize to one answer for the caption to name it`);
    if (respelled.length && new Set(prompt.votes).size !== prompt.votes.length) throw new Error(`${prompt.id}: "every spelling would count once" needs every raw spelling to differ`);
    const note = respelled.length ? `${listOf(respelled.map((vote) => `"${vote}"`))} ${respelled.length === 1 ? 'normalizes' : 'normalize'} to ${prompt.normalized[prompt.votes.indexOf(respelled[0])]}, so ` : '';
    let verdict;
    if (prompt.action === 'kept') verdict = `agreement ${f2(prompt.agreement)}${prompt.agreement === 1 ? ', unanimous' : (prompt.agreement === trace.threshold ? ', at the threshold' : '')}. Kept as ${prompt.label}.`;
    else verdict = prompt.reason.startsWith('tie') ? `a ${prompt.reason}, the teacher could not settle it. Dropped.` : `${prompt.reason}. Dropped.`;
    const tail = respelled.length ? ' Without normalization every spelling would count once and the prompt would be dropped.' : '';
    beats.push({ kind: 'prompt', start: t, duration: PROMPT_BEAT, index, caption: `${prompt.id}: ${note}${counts}: ${verdict}${tail}` });
    t += PROMPT_BEAT;
  });
  const dropped = trace.prompts.filter((p) => p.action === 'dropped').map((p) => p.id);
  if (!dropped.length) throw new Error('the summary names the prompts that wait: at least one must be dropped');
  beats.push({ kind: 'summary', start: t, duration: SUMMARY,
    caption: `Kept ${trace.kept} of ${n} with the majority answer as the label; ${listOf(dropped)} ${dropped.length === 1 ? 'waits' : 'wait'} for a human or for more samples.` });
  t += SUMMARY;
  beats.push({ kind: 'shipped', start: t, duration: SHIPPED,
    caption: `What shipped, on the same samples: the first sample as the label. ${groups.map((group) => (group.status === 'unsettled' ? `${listOf(group.rows.map((row) => `${row.id} got ${row.first}`))} for ${group.rows.length === 1 ? 'a prompt' : 'prompts'} the teacher could not settle` : `${group.rows[0].id} got ${group.rows[0].first}, a minority answer against a majority`)).join('; ')}: ${trace.shipped.wrong} of ${n} labels wrong or unsettled.` });
  t += SHIPPED;
  beats.push({ kind: 'outro', start: t, duration: OUTRO,
    caption: `Count the normalized answers, read the most common, compare its share with the threshold: one Counter and two comparisons turn noisy samples into labels the student can trust.` });
  t += OUTRO;
  beats.push({ kind: 'practice-intro', start: t, duration: PRACTICE_INTRO,
    caption: `Practice variation: grade kept prompts gold when the teacher was unanimous and silver when a majority agreed, so the training loop can weight them.` });
  t += PRACTICE_INTRO;
  const tierIds = (tier) => trace.practice.tiers.filter((row) => row.tier === tier).map((row) => row.id);
  beats.push({ kind: 'practice', start: t, duration: PRACTICE,
    caption: `gold ${trace.practice.counts.gold} (${tierIds('gold').join(', ')} at 1.00), silver ${trace.practice.counts.silver} (${tierIds('silver').join(', ')}), dropped ${trace.practice.counts.dropped} (${tierIds('dropped').join(', ')}): the same prompts are kept, now with a grade.` });
  t += PRACTICE;
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the rows drop in; the highlight slides from row to row as each prompt's beat begins; a
// respelled chip snaps to its normalized spelling inside an amber ring that closes in, the old spelling rising out as
// the new one drops in; each chip sends a token of its answer's colour into the tally, landing as the chip is counted
// while the bar of that answer grows by one unit to meet it; the decision drops in; the summary rings the kept tags
// in green and the dropped one in red; what shipped closes a red ring on each first chip that went wrong; the outro
// draws the threshold down the tallies; the practice swaps the tags for tiers and rings the gold one.
export const DROP = 8, CLOSE_IN = 6, FLY = 0.36, TOKEN = 10, TAKEOFF = 17;
export { FEED_AT, FEED_EACH };
const STAGES = ['intro', 'prompt', 'summary', 'shipped', 'outro', 'practice-intro', 'practice'];

export function sceneAt(timeline, trace, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const stage = STAGES.indexOf(beat.kind);
  const shippedAlpha = beat.kind === 'shipped' ? ease(ramp(local, 0.2, 0.6)) : (beat.kind === 'intro' && local >= INTRO_LATE_AT ? ease(ramp(local, INTRO_LATE_AT, 0.6)) : 0);
  const practiceAlpha = beat.kind === 'practice' ? ease(ramp(local, 0.2, 0.8)) : (stage > 6 ? 1 : 0);
  const rows = trace.prompts.map((prompt, index) => {
    let normalized = 0;      // 0..1: how far the chips have snapped to their normalized text
    let fed = 0;             // how many chips have been counted
    let decided = 0;         // 0..1: the decision tag
    let snap = 0;            // 0..1, at a steady pace: a respelled chip's old spelling rising out, then the new dropping in
    const tokens = [];       // the chips on their way into the tally
    if (beat.kind === 'prompt') {
      if (index < beat.index) { normalized = 1; snap = 1; fed = prompt.votes.length; decided = 1; } else if (index === beat.index) {
        snap = ramp(local, NORMALIZE_AT, NORMALIZE);
        normalized = ease(snap);
        fed = Math.min(prompt.votes.length, Math.floor(Math.max(0, local - FEED_AT) / FEED_EACH));
        decided = ease(ramp(local, DECIDE_AT, DECIDE));
        // Chip i is counted at FEED_AT + (i + 1) * FEED_EACH; its token takes off FLY seconds before and lands then,
        // at the end of the bar of its answer, in the slot it fills.
        prompt.normalized.forEach((answer, i) => {
          if (i < fed) return;
          const p = ramp(local, FEED_AT + (i + 1) * FEED_EACH - FLY, FLY);
          if (p > 0) tokens.push({ i, answer, slot: prompt.normalized.slice(0, i + 1).filter((vote) => vote === answer).length, p });
        });
      }
    } else if (stage > 1) { normalized = 1; snap = 1; fed = prompt.votes.length; decided = 1; }
    const counts = prompt.counts.map(([answer]) => ({ answer, count: prompt.normalized.slice(0, fed).filter((v) => v === answer).length, total: prompt.counts.find(([a]) => a === answer)[1] }));
    const tier = trace.practice.tiers[index].tier;
    return { ...prompt, alpha: beat.kind === 'intro' ? ease(ramp(local, 0.1 + index * 0.15, 0.5)) : 1, normalized, snap, fed, decided, counts, tier, tokens,
      current: beat.kind === 'prompt' && beat.index === index, shipped: trace.shipped.labels[index] };
  });
  const keptSoFar = rows.filter((row) => row.decided >= 1 && row.action === 'kept').length;
  const decidedSoFar = rows.filter((row) => row.decided >= 1).length;
  const caption = beat.kind === 'intro' && local >= INTRO_LATE_AT ? beat.captionLate : beat.caption;
  // The highlight slides in from the row before; the rings and the threshold come and go within their steps.
  const highlight = beat.kind === 'prompt' ? { row: beat.index, from: beat.index > 0 ? beat.index - 1 : null, p: ramp(local, 0, 0.35) } : null;
  const summaryRings = beat.kind === 'summary' ? rows.map((row, index) => ({ close: ramp(local, 0.2 + index * 0.25, 0.45), gone: ramp(local, 1.9, 0.4) })) : null;
  const threshold = beat.kind === 'outro' ? { draw: ramp(local, 0.2, 0.8), gone: ramp(local, 1.5, 0.4) } : null;
  const goldRing = beat.kind === 'practice' ? { close: ramp(local, 1.0, 0.5), gone: ramp(local, 2.8, 0.4) } : null;
  // The tags turn into tiers at a steady pace, crossing over when practiceAlpha passes one half.
  const tierSwap = beat.kind === 'practice' ? ramp(local, 0.2, 0.8) : (stage > 6 ? 1 : 0);
  return { t, beatIndex, beat: beat.kind, caption, rows, keptSoFar, decidedSoFar, shippedAlpha, practiceAlpha, finished: t >= timeline.duration,
    highlight, summaryRings, threshold, goldRing, tierSwap };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', PANEL = '#1e2740', LINE = '#232c40', BG = '#0d1119';
const BLUE = '#5da2ff', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e06767';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const ROW0 = 96, ROW_H = 70, CHIP_X = 72, CHIP_W = 72, CHIP_GAP = 6, TALLY_X = 480, TALLY_W = 96, TAG_X = 684;
const ANSWER_COLOURS = { billing: '#5da2ff', access: '#9fc4ff', outage: '#2f5f9e' };
export const COLOR = { ink: INK, dim: DIM, panel: PANEL, line: LINE, blue: BLUE, green: GREEN, amber: AMBER, red: RED, answer: ANSWER_COLOURS };
export const BAR_X = TALLY_X + 56;
export const rowY = (index) => ROW0 + index * ROW_H;
export const chipX = (i) => CHIP_X + i * (CHIP_W + CHIP_GAP);
export const barY = (y, rank) => y - 12 + rank * 14;
export const THRESHOLD = { top: ROW0 - 16, below: 30 };

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, Math.max(0, w), h, r);
  else ctx.rect(x, y, Math.max(0, w), h);
}

// The width of a text: measured by the canvas, or 0.6 em a character where it cannot measure.
function textWidth(ctx, text, size) {
  ctx.font = `${size}px ${MONO}`;
  const measured = ctx.measureText(text);
  return measured && measured.width > 0 ? measured.width : text.length * size * 0.6;
}

// A ring that closes in on a box from CLOSE_IN outside it, and leaves as `gone` goes to 1.
function ring(ctx, x, y, w, h, color, close, gone, width = 1.5) {
  if (close <= 0 || gone >= 1) return;
  const out = CLOSE_IN * (1 - ease(close));
  ctx.globalAlpha = 1 - gone;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  rounded(ctx, x - out, y - out, w + 2 * out, h + 2 * out, 4 + out); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
}

// A text that is swapped for another as p goes steadily from 0 to 1: the old one rises out over the first half, the
// new one drops in over the second.
function swapping(p) {
  if (p <= 0) return { next: false, lift: 0, alpha: 1 };
  if (p >= 1) return { next: true, lift: 0, alpha: 1 };
  return p < 0.5 ? { next: false, lift: DROP * ease(p / 0.5), alpha: 1 - p / 0.5 } : { next: true, lift: DROP * (1 - ease((p - 0.5) / 0.5)), alpha: (p - 0.5) / 0.5 };
}

export function tagOf(row, tiered) {
  if (tiered && row.action === 'kept') return { text: `${row.tier}: ${row.label} (${f2(row.agreement)})`, color: row.tier === 'gold' ? AMBER : DIM };
  if (row.action === 'kept') return { text: `kept: ${row.label} (${f2(row.agreement)})`, color: GREEN };
  return { text: `dropped: ${row.reason}`, color: RED };
}

// The decision column starts at TAG_X, or further left where its longest tag, at 0.6 em a character (the widest
// common monospace advance), would leave its ring, closing in from CLOSE_IN outside, no room at the canvas edge: a
// drop for agreement below the threshold reads "dropped: agreement 0.50 below 0.75", 34 characters.
export function tagXOf(trace) {
  const texts = trace.prompts.flatMap((prompt, index) => {
    const row = { ...prompt, tier: trace.practice.tiers[index].tier };
    return [tagOf(row, false).text, tagOf(row, true).text];
  });
  const widest = Math.max(...texts.map((text) => text.length)) * 10.5 * 0.6;
  return Math.min(TAG_X, Math.floor(W - 6 - CLOSE_IN - widest));
}

export function drawScene(ctx, scene, trace) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.font = `13px ${MONO}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const tagX = tagXOf(trace);                          // the decision column
  ctx.fillStyle = INK;
  ctx.fillText(`majority vote over teacher samples: keep the most common answer when at least ${f2(trace.threshold)} of the samples agree`, 28, 36);
  ctx.font = `10px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('samples (normalized as they are counted)', CHIP_X, 62);
  ctx.fillText('tally', TALLY_X, 62);
  const tier = swapping(scene.tierSwap);               // the tags turning into tiers
  ctx.globalAlpha = tier.alpha;
  ctx.fillText(tier.next ? 'tier' : 'decision', tagX, 62 - tier.lift);
  ctx.globalAlpha = 1;

  // The highlight of the current prompt, sliding in from the row before (dropping in for the first).
  if (scene.highlight) {
    const { row, from, p } = scene.highlight;
    const y = from === null ? rowY(row) - DROP * (1 - ease(p)) : lerp(rowY(from), rowY(row), ease(p));
    ctx.fillStyle = PANEL; rounded(ctx, 24, y - 20, 852, ROW_H - 8, 6); ctx.fill();
  }

  scene.rows.forEach((row, index) => {
    if (row.alpha <= 0) return;
    const y = rowY(index) - DROP * (1 - row.alpha);
    const prompt = trace.prompts[index];
    ctx.globalAlpha = row.alpha;
    ctx.font = `11px ${MONO}`;
    ctx.fillStyle = row.current ? INK : DIM;
    ctx.fillText(row.id, 32, y + 4);
    // The five chips.
    row.votes.forEach((vote, i) => {
      const x = chipX(i);
      const respelled = vote !== prompt.normalized[i];
      const snap = respelled ? swapping(row.snap) : { next: row.normalized >= 0.5, lift: 0, alpha: 1 };
      const shown = snap.next ? prompt.normalized[i] : vote;
      const counted = i < row.fed;
      ctx.fillStyle = counted ? ANSWER_COLOURS[shown] || BLUE : PANEL;
      rounded(ctx, x, y - 10, CHIP_W, 20, 4); ctx.fill();
      if (respelled && row.normalized > 0 && !counted) {        // the amber ring closes in as the chip snaps
        const out = CLOSE_IN * (1 - row.normalized);
        ctx.strokeStyle = AMBER; rounded(ctx, x - out, y - 10 - out, CHIP_W + 2 * out, 20 + 2 * out, 4 + out); ctx.stroke();
      }
      ctx.globalAlpha = row.alpha * snap.alpha;
      ctx.fillStyle = counted ? BG : INK;
      ctx.font = `10px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(shown.length > 9 ? shown.slice(0, 9) : shown, x + CHIP_W / 2, y + 4 - snap.lift);
      ctx.textAlign = 'left';
      ctx.globalAlpha = row.alpha;
      // What shipped: the first chip is the label; a red ring closes in on it where that went wrong.
      if (i === 0 && scene.shippedAlpha > 0 && row.shipped.status !== 'same') {
        const out = CLOSE_IN * (1 - scene.shippedAlpha);
        ctx.globalAlpha = row.alpha * scene.shippedAlpha;
        ctx.strokeStyle = RED;
        ctx.lineWidth = 2;
        rounded(ctx, x - 2 - out, y - 12 - out, CHIP_W + 4 + 2 * out, 24 + 2 * out, 5 + out); ctx.stroke();
        ctx.lineWidth = 1;
        ctx.globalAlpha = row.alpha;
      }
    });
    // The tally bars, in most-common order; a bar grows by one unit as each token of its answer comes in.
    const unit = TALLY_W / row.votes.length;
    row.counts.forEach((entry, k) => {
      const by = barY(y, k);
      const coming = row.tokens.filter((token) => token.answer === entry.answer).reduce((sum, token) => sum + ease(token.p), 0);
      ctx.fillStyle = LINE;
      ctx.fillRect(BAR_X, by, TALLY_W, 9);
      ctx.fillStyle = ANSWER_COLOURS[entry.answer] || BLUE;
      ctx.fillRect(BAR_X, by, (entry.count + coming) * unit, 9);
      ctx.fillStyle = DIM;
      ctx.font = `9.5px ${MONO}`;
      ctx.fillText(entry.answer, TALLY_X, by + 8);
      ctx.fillStyle = INK;
      ctx.fillText(String(entry.count), BAR_X + TALLY_W + 6, by + 8);
    });
    // The tokens on their way from the chips to the slots they fill: each takes off from just above its chip, so the
    // slow start of its flight leaves the chip's text clear.
    for (const token of row.tokens) {
      const rank = row.counts.findIndex((entry) => entry.answer === token.answer);
      const q = ease(token.p);
      const x = lerp(chipX(token.i) + CHIP_W / 2, BAR_X + token.slot * unit, q);
      const ty = lerp(y - TAKEOFF, barY(y, rank) + 4.5, q);
      ctx.fillStyle = ANSWER_COLOURS[token.answer] || BLUE;
      rounded(ctx, x - TOKEN / 2, ty - TOKEN / 2, TOKEN, TOKEN, 2); ctx.fill();
    }
    // The decision tag, or the tier in the practice.
    if (row.decided > 0) {
      const swap = row.action === 'kept' ? tier : { next: false, lift: 0, alpha: 1 };
      const tag = tagOf(row, swap.next);
      ctx.globalAlpha = row.alpha * row.decided * swap.alpha;
      ctx.font = `10.5px ${MONO}`;
      ctx.fillStyle = tag.color;
      ctx.fillText(tag.text, tagX, y + 4 - DROP * (1 - row.decided) - swap.lift);
      ctx.globalAlpha = 1;
      if (scene.summaryRings) {
        const { close, gone } = scene.summaryRings[index];
        ring(ctx, tagX - 5, y - 9, textWidth(ctx, tag.text, 10.5) + 10, 18, row.action === 'kept' ? GREEN : RED, close, gone);
      }
      if (scene.goldRing && row.tier === 'gold') ring(ctx, tagX - 5, y - 9, textWidth(ctx, tag.text, 10.5) + 10, 18, AMBER, scene.goldRing.close, scene.goldRing.gone);
      if (scene.shippedAlpha > 0) {
        ctx.globalAlpha = row.alpha * scene.shippedAlpha;
        ctx.fillStyle = row.shipped.status === 'same' ? DIM : RED;
        ctx.font = `9.5px ${MONO}`;
        const note = row.shipped.status === 'same' ? `shipped ${row.shipped.first}: same` : (row.shipped.status === 'minority' ? `shipped ${row.shipped.first}: minority` : `shipped ${row.shipped.first}: unsettled`);
        ctx.fillText(note, tagX, y + 20 - DROP * (1 - scene.shippedAlpha));
      }
    }
    ctx.globalAlpha = 1;
  });
  // The outro: the threshold drawn down the tallies, then gone.
  const { threshold } = scene;
  if (threshold && threshold.draw > 0 && threshold.gone < 1) {
    const x = BAR_X + trace.threshold * TALLY_W;
    const bottom = rowY(scene.rows.length - 1) + THRESHOLD.below;
    ctx.globalAlpha = 1 - threshold.gone;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, THRESHOLD.top); ctx.lineTo(x, lerp(THRESHOLD.top, bottom, ease(threshold.draw))); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.font = `9.5px ${MONO}`;
    ctx.fillStyle = AMBER;
    ctx.textAlign = 'center';
    ctx.fillText(`threshold ${f2(trace.threshold)}`, x, THRESHOLD.top - 4);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  // Footer.
  const fy = ROW0 + scene.rows.length * ROW_H - 10;
  ctx.font = `11px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText(`kept ${scene.keptSoFar} of ${scene.decidedSoFar} decided`, 32, fy);
  if (scene.shippedAlpha > 0) {
    ctx.globalAlpha = scene.shippedAlpha;
    ctx.fillStyle = RED;
    ctx.fillText(`what shipped: ${trace.shipped.wrong} of ${trace.prompts.length} first-sample labels wrong or unsettled`, 300, fy - DROP * (1 - scene.shippedAlpha));
    ctx.globalAlpha = 1;
  }
  if (tier.next) {
    ctx.globalAlpha = tier.alpha;
    ctx.fillStyle = AMBER;
    ctx.fillText(`gold ${trace.practice.counts.gold}, silver ${trace.practice.counts.silver}, dropped ${trace.practice.counts.dropped}`, 300, fy - tier.lift);
  }
  ctx.globalAlpha = 1;
}
