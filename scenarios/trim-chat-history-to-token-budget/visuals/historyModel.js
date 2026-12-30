// The lesson's animation, without a DOM: the same trim_history as solution.py
// (and the practice answer's extra step), run on the same conversation
// (python/fixtures/conversation.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays a further conversation
// (python/fixtures/alternate-inputs.json, traced in alternate-traces.json),
// and every caption is worked out from the trace.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const lerp = (from, to, p) => from + (to - from) * p;

// count_tokens from solution.py: one token per whitespace-separated word.
export function countTokens(text) {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

// trim_history from solution.py.
export function trimHistory(system, history, budget) {
  if (history.length === 0) throw new Error('history must hold at least one message');
  let used = countTokens(system.content);
  const newest = countTokens(history[history.length - 1].content);
  if (used + newest > budget) throw new Error(`the system message and the newest message need ${used + newest} tokens, budget is ${budget}`);
  const kept = [];
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const cost = countTokens(history[index].content);
    if (used + cost > budget) break;
    kept.push(history[index]);
    used += cost;
  }
  kept.reverse();
  return { messages: [system, ...kept], used };
}

// trim_history from practice_answer.py: never begin with an assistant reply.
export function trimHistoryFromUserTurn(system, history, budget) {
  const { messages, used } = trimHistory(system, history, budget);
  const kept = messages.slice(1);
  let total = used;
  while (kept.length > 1 && kept[0].role === 'assistant') {
    total -= countTokens(kept[0].content);
    kept.shift();
  }
  return { messages: [system, ...kept], used: total };
}

// What shipped: the same loop, walking from the oldest turn.
function oldestFirst(system, history, budget) {
  const kept = [];
  let used = countTokens(system.content);
  for (const message of history) {
    const cost = countTokens(message.content);
    if (used + cost > budget) break;
    kept.push(message);
    used += cost;
  }
  return { kept, used };
}

const indexesIn = (messages, history) => history.map((message, index) => (messages.includes(message) ? index : -1)).filter((index) => index >= 0);

export function buildTrace(data) {
  const { system, history, budget, practiceBudget } = data;
  const systemTokens = countTokens(system.content);
  const costs = history.map((message) => countTokens(message.content));
  const steps = [];
  let used = systemTokens;
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const cost = costs[index];
    const keep = used + cost <= budget;
    steps.push({ index, role: history[index].role, cost, before: used, total: used + cost, keep });
    if (!keep) break;
    used += cost;
  }
  const result = trimHistory(system, history, budget);
  const kept = indexesIn(result.messages, history);
  const dropped = history.map((_, index) => index).filter((index) => !kept.includes(index));
  const shipped = oldestFirst(system, history, budget);
  const before = trimHistory(system, history, practiceBudget);
  const after = trimHistoryFromUserTurn(system, history, practiceBudget);
  const beforeKept = indexesIn(before.messages, history);
  const afterKept = indexesIn(after.messages, history);
  return {
    budget,
    systemTokens,
    costs,
    roles: history.map((message) => message.role),
    total: systemTokens + costs.reduce((sum, cost) => sum + cost, 0),
    steps,
    kept,
    dropped,
    used: result.used,
    remaining: budget - result.used,
    wouldStillFit: dropped.filter((index) => costs[index] <= budget - result.used),
    shipped: { kept: indexesIn(shipped.kept, history), used: shipped.used, newestSent: shipped.kept.includes(history[history.length - 1]) },
    practice: {
      budget: practiceBudget,
      before: { kept: beforeKept, used: before.used, firstRole: before.messages[1].role },
      after: { kept: afterKept, used: after.used, firstRole: after.messages[1].role },
      removed: beforeKept.filter((index) => !afterKept.includes(index)),
    },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The conversation and its budget
// appear, the system message is charged, each turn from the newest back is
// weighed against what is left, the walk stops, the kept turns go back to
// oldest first, and the shipped rule is laid beside the result; about half a
// minute, then the practice variation.
const INTRO = 3.2;
const INTRO_LATE_AT = 1.7;      // when the "what shipped" caption appears
const SYSTEM = 2.0;
const STEP = 2.4;
const GAP = 2.6;
const ORDER = 2.4;
const SHIPPED = 2.8;
const PRACTICE_INTRO = 2.6;
const PRACTICE = 2.8;
const SLIDE_AT = 0.2;           // inside a step beat: when the cursor starts moving
const SLIDE = 0.6;              // and how long it takes to reach its turn
const LAND = SLIDE_AT + SLIDE;  // the moment the turn is weighed

const turn = (index) => index + 1;                    // the page counts turns from 1
const span = (indexes) => (indexes.length === 1 ? `turn ${turn(indexes[0])}` : `turns ${turn(indexes[0])} ${indexes.length === 2 ? 'and' : 'to'} ${turn(indexes[indexes.length - 1])}`);
// How what shipped spent the budget against the trim: within two tokens of it reads as nearly the same.
const spendOf = (shipped, used) => (Math.abs(shipped - used) <= 2 ? 'Nearly the same spend' : (shipped > used ? 'More of the budget spent' : 'Less of the budget spent'));

// What the captions can state truthfully and the canvas has room for; buildTimeline refuses anything else.
function refuse(trace) {
  const n = trace.costs.length;
  if (trace.total <= trace.budget) throw new Error(`the conversation fits its budget of ${trace.budget}: nothing has to go`);
  if (trace.roles[n - 1] !== 'user') throw new Error('the newest turn must be the question being asked');
  if (n > 7) throw new Error(`${n} turns; the canvas has rows for seven`);
  trace.costs.forEach((cost, index) => {
    if (cost > 25) throw new Error(`turn ${turn(index)} costs ${cost} tokens; a row's bar and count have room for 25`);
  });
  if (trace.kept.length < 2 || trace.shipped.kept.length < 2) throw new Error('the captions count the turns kept, and those what shipped sent, in the plural');
  if (trace.wouldStillFit.length > 1) throw new Error(`turns ${trace.wouldStillFit.map(turn).join(' and ')} would still fit; the gap caption names one`);
  const stop = trace.steps[trace.steps.length - 1];
  if (stop.total > METER_TOP) throw new Error(`the turn that stops the walk reaches ${stop.total} tokens, over the meter's top of ${METER_TOP}`);
  if (trace.remaining < 5) throw new Error(`${trace.remaining} tokens left under the budget; the label of the turn that stops the walk needs five`);
  const { practice } = trace;
  if (practice.before.firstRole !== 'assistant' || practice.removed.length !== 1) throw new Error('the practice drops exactly one assistant reply from the front');
  // The budget line slides to the practice budget while the turns the practice walk does not keep fade; when they are
  // half gone it must still be at or above what is used, or the meter shows more used than its budget.
  if ((trace.budget + practice.budget) / 2 < trace.used) throw new Error(`the budget line, halfway from ${trace.budget} to ${practice.budget}, passes below the ${trace.used} tokens used before the turns the practice drops fade`);
}

export function buildTimeline(trace) {
  refuse(trace);
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const n = trace.costs.length;
  add({ kind: 'intro',
    caption: `A system message and ${n} turns, oldest at the top: ${trace.total} tokens in all, and a budget of ${trace.budget}. Something has to go.`,
    captionLate: `What shipped kept the first turns that fit, ${span(trace.shipped.kept)}, and never sent turn ${n}: the question being asked.` }, INTRO);
  add({ kind: 'system',
    caption: `The system message is always sent, so it is charged first: ${trace.systemTokens} of ${trace.budget} tokens.` }, SYSTEM);
  for (const step of trace.steps) {
    const sum = `${step.before} + ${step.cost} = ${step.total}`;
    add({ kind: 'step', index: step.index, keep: step.keep,
      caption: step.keep
        ? `Turn ${turn(step.index)} (${step.role}, ${step.cost} tokens): ${sum}, at most ${trace.budget}. Keep it.`
        : `Turn ${turn(step.index)} (${step.role}, ${step.cost} tokens): ${sum}, over ${trace.budget}. Stop: break ends the walk here.` }, STEP);
  }
  const fit = trace.wouldStillFit;
  const stop = trace.steps[trace.steps.length - 1];
  add({ kind: 'gap',
    caption: fit.length
      ? `Turn ${turn(fit[0])} costs ${trace.costs[fit[0]]} tokens and ${trace.remaining} are left, so it would still fit. It stays out: taking it would skip turn ${turn(stop.index)} and leave a hole in the conversation.`
      : `Everything older than turn ${turn(stop.index)} stays out: the history sent is one unbroken run ending at the newest turn.` }, GAP);
  add({ kind: 'order',
    caption: `kept.reverse() puts the ${trace.kept.length} kept turns back in oldest-first order. Sent: the system message, then ${span(trace.kept)}, ${trace.used} of ${trace.budget} tokens.` }, ORDER);
  add({ kind: 'shipped',
    caption: `What shipped walked from the top: ${span(trace.shipped.kept)}, ${trace.shipped.used} tokens. ${spendOf(trace.shipped.used, trace.used)}, and turn ${n}, the question being asked, was not sent.` }, SHIPPED);
  const { practice } = trace;
  add({ kind: 'practice-intro',
    caption: `Practice variation: at a budget of ${practice.budget} the walk keeps ${span(practice.before.kept)}, ${practice.before.used} tokens, and the oldest of them is an ${practice.before.firstRole} reply whose question was cut.` }, PRACTICE_INTRO);
  const removed = practice.removed;
  add({ kind: 'practice',
    caption: `Drop it: pop turn ${turn(removed[0])} from the front and give back its ${trace.costs[removed[0]]} tokens. Sent: the system message, then ${span(practice.after.kept)}, ${practice.after.used} tokens, beginning with a ${practice.after.firstRole} turn.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// Where each sent message sits in the budget meter: a stack of token blocks
// from zero upward, in the order given.
function stackOf(keys, tokensOf) {
  const blocks = new Map();
  let bottom = 0;
  for (const key of keys) {
    blocks.set(key, bottom);
    bottom += tokensOf(key);
  }
  return blocks;
}

// A block moves between two stacks; one that is only in the first fades out
// where it stood, one that is only in the second fades in where it will stand.
function blend(from, to, p, tokensOf) {
  const keys = new Set([...from.keys(), ...to.keys()]);
  const blocks = [];
  for (const key of keys) {
    const inFrom = from.has(key);
    const inTo = to.has(key);
    blocks.push({
      key,
      tokens: tokensOf(key),
      bottom: inFrom && inTo ? lerp(from.get(key), to.get(key), p) : (inFrom ? from.get(key) : to.get(key)),
      alpha: inFrom && inTo ? 1 : (inFrom ? 1 - p : p),
    });
  }
  return blocks.filter((block) => block.alpha > 0).sort((a, b) => a.bottom - b.bottom);
}

// The drawable state at `elapsed` seconds: one row per message with its
// state, the cursor, the budget meter's blocks and budget line, the block that
// would not fit, the shipped rule's outline, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const indexOfKind = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const at = (kind) => indexOfKind(kind);
  const after = (kind) => beatIndex > at(kind);
  const during = (kind) => beatIndex === at(kind);
  const n = trace.costs.length;
  const tokensOf = (key) => (key === 'system' ? trace.systemTokens : trace.costs[key]);

  // How far the walk has got: the steps whose turn has been weighed.
  const firstStep = timeline.beats.findIndex((b) => b.kind === 'step');
  const stepsDone = trace.steps.filter((step, order) => beatIndex > firstStep + order || (beatIndex === firstStep + order && local >= LAND)).length;
  const weighed = trace.steps.slice(0, stepsDone);
  const keptSoFar = weighed.filter((step) => step.keep).map((step) => step.index);
  const stopped = weighed.some((step) => !step.keep);
  const stopIndex = trace.steps[trace.steps.length - 1].keep ? -1 : trace.steps[trace.steps.length - 1].index;
  const systemCharged = after('system') || (during('system') && local >= 0.5);

  // The practice variation re-runs the walk at a tighter budget.
  const practiceIntro = during('practice-intro') ? easeInOut(ramp(local, 0.3, 1.2)) : (after('practice-intro') ? 1 : 0);
  const practiceDrop = during('practice') ? easeInOut(ramp(local, 0.4, 1.0)) : (after('practice') ? 1 : 0);
  // Which part of the story the rows are telling.
  const phase = practiceDrop > 0 ? 'practice' : (practiceIntro > 0 ? 'practice-intro' : (after('gap') ? 'sent' : (during('gap') ? 'gap' : 'walk')));
  const stateOf = (index) => {
    if (phase === 'practice') {
      if (trace.practice.after.kept.includes(index)) return 'kept';
      return trace.practice.removed.includes(index) ? 'removed' : 'dropped';
    }
    if (phase === 'practice-intro') return (practiceIntro >= 0.5 ? trace.practice.before.kept : trace.kept).includes(index) ? 'kept' : 'dropped';
    if (phase === 'sent') return trace.kept.includes(index) ? 'kept' : 'dropped';
    if (phase === 'gap') {
      if (trace.kept.includes(index)) return 'kept';
      if (index === stopIndex) return 'stop';
      return trace.wouldStillFit.includes(index) ? 'waiting' : 'dropped';
    }
    if (keptSoFar.includes(index)) return 'kept';
    if (stopped && index === stopIndex) return 'stop';
    return stopped && index < stopIndex ? 'dropped' : 'waiting';
  };
  const rows = [{ key: 'system', role: 'system', tokens: trace.systemTokens, content: data.system.content, state: systemCharged ? 'system' : 'waiting' }];
  for (let index = 0; index < n; index += 1) {
    rows.push({ key: index, role: trace.roles[index], tokens: trace.costs[index], content: data.history[index].content, state: stateOf(index) });
  }
  const wouldFit = phase === 'gap' ? trace.wouldStillFit : [];

  // The cursor: on the system row while it is charged, then sliding from turn
  // to turn, newest first.
  let cursor = null;
  if (during('system')) cursor = { row: 0, alpha: 1 };
  else if (beat.kind === 'step') {
    const order = beatIndex - firstStep;
    const fromRow = order === 0 ? 0 : trace.steps[order - 1].index + 1;
    cursor = { row: lerp(fromRow, beat.index + 1, easeInOut(ramp(local, SLIDE_AT, SLIDE))), alpha: 1 };
  }

  // The meter. During the walk blocks stack in the order they were kept
  // (newest first above the system message); kept.reverse() re-stacks them
  // oldest first; the practice re-runs at a lower budget line.
  const walkStack = stackOf(['system', ...trace.steps.filter((step) => step.keep).map((step) => step.index)], tokensOf);
  const sentStack = stackOf(['system', ...trace.kept], tokensOf);
  const beforeStack = stackOf(['system', ...trace.practice.before.kept], tokensOf);
  const afterStack = stackOf(['system', ...trace.practice.after.kept], tokensOf);
  let blocks;
  if (practiceDrop > 0) blocks = blend(beforeStack, afterStack, practiceDrop, tokensOf);
  else if (practiceIntro > 0) blocks = blend(sentStack, beforeStack, practiceIntro, tokensOf);
  else if (after('order')) blocks = blend(sentStack, sentStack, 1, tokensOf);
  else if (during('order')) blocks = blend(walkStack, sentStack, easeInOut(ramp(local, 0.3, 1.2)), tokensOf);
  else {
    blocks = [];
    if (systemCharged) blocks.push({ key: 'system', tokens: trace.systemTokens, bottom: 0, alpha: during('system') ? ramp(local, 0.5, 0.4) : 1 });
    for (const index of keptSoFar) blocks.push({ key: index, tokens: trace.costs[index], bottom: walkStack.get(index), alpha: 1 });
    if (beat.kind === 'step' && beat.keep && local >= LAND) blocks[blocks.length - 1].alpha = ramp(local, LAND, 0.35);
  }
  const used = blocks.reduce((sum, block) => sum + (block.alpha >= 0.5 ? block.tokens : 0), 0);
  // The turn that does not fit, drawn above what is used so the overshoot shows.
  let overflow = null;
  if (stopIndex >= 0 && practiceIntro === 0) {
    const stopBeat = timeline.beats.findIndex((b) => b.kind === 'step' && !b.keep);
    const alpha = beatIndex === stopBeat ? ramp(local, LAND, 0.35) : (beatIndex > stopBeat && !after('gap') ? 1 : 0);
    if (alpha > 0) overflow = { key: stopIndex, tokens: trace.costs[stopIndex], bottom: trace.used, alpha };
  }
  const budget = lerp(trace.budget, trace.practice.budget, practiceIntro);
  const shipped = during('shipped') ? { alpha: easeInOut(ramp(local, 0.2, 0.8)), kept: trace.shipped.kept, used: trace.shipped.used } : null;

  const caption = beat.kind === 'intro' && local >= INTRO_LATE_AT ? beat.captionLate : beat.caption;
  return { t, beatIndex, beat: beat.kind, caption, rows, cursor, blocks, overflow, used, budget, wouldFit, shipped,
    intro: beat.kind === 'intro' ? local : null, finished: t >= timeline.duration };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', BAR = '#3b4a66';
const BLUE = '#5da2ff', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
export const COLOR = { ink: INK, dim: DIM, line: LINE, bg: BG, bar: BAR, blue: BLUE, green: GREEN, amber: AMBER, red: RED };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const ROW_Y = 78, ROW_H = 43;       // the eight message rows
export const LABEL_X = 46, BAR_X = 150, TEXT_X = 314;
export const TOKEN_PX = 5.2;               // bar length per token in a row
export const METER_X = 716, METER_W = 86, METER_Y0 = 78, METER_Y1 = 422;
export const METER_TOP = 104;                     // tokens at the top of the meter: a little above the whole conversation

const meterY = (tokens) => METER_Y1 - (Math.max(0, Math.min(METER_TOP, tokens)) / METER_TOP) * (METER_Y1 - METER_Y0);
const rowY = (row) => ROW_Y + row * ROW_H;

// The first words of a message, cut at a word boundary to fit its row.
export function preview(content, limit = 40) {
  if (content.length <= limit) return content;
  const cut = content.slice(0, limit + 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[.,;:!?]+$/, '')}...`;
}

function drawRows(ctx, scene) {
  scene.rows.forEach((row, position) => {
    const y = rowY(position);
    const appear = scene.intro === null ? 1 : ramp(scene.intro, 0.1 + position * 0.12, 0.4);
    if (appear <= 0) return;
    const dim = row.state === 'dropped' || row.state === 'removed';
    ctx.globalAlpha = appear * (dim ? 0.38 : 1);
    ctx.font = `11px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = row.state === 'kept' ? GREEN : row.state === 'system' ? BLUE : row.state === 'stop' ? RED : DIM;
    ctx.fillText(row.key === 'system' ? 'system' : `${row.key + 1} ${row.role}`, LABEL_X, y + 17);
    const length = row.tokens * TOKEN_PX;
    ctx.fillStyle = row.state === 'kept' ? GREEN : row.state === 'system' ? BLUE : row.state === 'stop' ? RED : BAR;
    ctx.fillRect(BAR_X, y + 6, length, 16);
    ctx.fillStyle = INK;
    ctx.fillText(String(row.tokens), BAR_X + length + 8, y + 18);
    ctx.fillStyle = dim ? DIM : INK;
    ctx.font = `10.5px ${MONO}`;
    ctx.fillText(preview(row.content), TEXT_X, y + 17);
    ctx.globalAlpha = appear;                  // a note under a dimmed row stays readable
    if (row.state === 'stop' || row.state === 'removed') {
      ctx.fillStyle = RED;
      ctx.fillText(row.state === 'stop' ? 'does not fit: stop' : 'reply without its question: dropped', TEXT_X, y + 32);
    }
    ctx.globalAlpha = 1;
    if (scene.wouldFit.includes(row.key)) {
      ctx.strokeStyle = AMBER;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(LABEL_X - 10, y + 1, 640, ROW_H - 8);
      ctx.setLineDash([]);
      ctx.fillStyle = AMBER;
      ctx.fillText('would fit, and is not taken', TEXT_X, y + 32);
    }
  });
  if (scene.shipped) {
    // What shipped: the first turns that fit, outlined together.
    const first = rowY(scene.shipped.kept[0] + 1);
    const last = rowY(scene.shipped.kept[scene.shipped.kept.length - 1] + 1);
    ctx.globalAlpha = scene.shipped.alpha;
    ctx.strokeStyle = AMBER;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(LABEL_X - 10, first + 1, 640, last - first + ROW_H - 8);
    ctx.setLineDash([]);
    ctx.fillStyle = AMBER;
    ctx.font = `10.5px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(`what shipped sent these: ${scene.shipped.used} tokens`, LABEL_X + 626, first - 4);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  if (scene.cursor) {
    const y = rowY(scene.cursor.row) + 14;
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.moveTo(LABEL_X - 8, y); ctx.lineTo(LABEL_X - 20, y - 6); ctx.lineTo(LABEL_X - 20, y + 6); ctx.closePath(); ctx.fill();
  }
}

function drawMeter(ctx, scene) {
  ctx.strokeStyle = LINE;
  ctx.strokeRect(METER_X, METER_Y0, METER_W, METER_Y1 - METER_Y0);
  // `labelTop` moves a label into the lower part of its block, clear of a line drawn across it.
  const block = (item, color, labelTop = null) => {
    const top = meterY(item.bottom + item.tokens);
    const bottom = meterY(item.bottom);
    ctx.globalAlpha = item.alpha;
    ctx.fillStyle = color;
    ctx.fillRect(METER_X + 1, top + 1, METER_W - 2, bottom - top - 2);
    if (bottom - top >= 16) {
      ctx.fillStyle = BG;
      ctx.font = `10.5px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(item.key === 'system' ? `system ${item.tokens}` : `turn ${item.key + 1}: ${item.tokens}`, METER_X + METER_W / 2, ((labelTop ?? top) + bottom) / 2 + 4);
    }
    ctx.globalAlpha = 1;
  };
  for (const item of scene.blocks) block(item, item.key === 'system' ? BLUE : GREEN);
  // The block that does not fit is cut by the budget line; its label sits under the line.
  if (scene.overflow) block(scene.overflow, RED, meterY(scene.budget) + 2);
  // The budget line.
  const y = meterY(scene.budget);
  ctx.strokeStyle = AMBER;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(METER_X - 12, y); ctx.lineTo(METER_X + METER_W + 12, y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = AMBER;
  ctx.font = `11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(`budget ${Math.round(scene.budget)}`, METER_X + METER_W + 16, y + 4);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(`used ${scene.used}`, METER_X + METER_W / 2, METER_Y1 + 20);
  ctx.fillStyle = DIM;
  ctx.fillText('tokens to send', METER_X + METER_W / 2, METER_Y0 - 10);
  ctx.textAlign = 'left';
}

export function drawScene(ctx, scene) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineWidth = 1;
  ctx.font = `13px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('trim_history: the system message first, then turns from the newest back, until one does not fit', 28, 36);
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('message', LABEL_X, ROW_Y - 10);
  ctx.fillText('tokens', BAR_X, ROW_Y - 10);
  ctx.fillText('first words', TEXT_X, ROW_Y - 10);
  drawRows(ctx, scene);
  drawMeter(ctx, scene);
  // The key.
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = BLUE; ctx.fillRect(28, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('always sent', 44, 467);
  ctx.fillStyle = GREEN; ctx.fillRect(140, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('kept', 156, 467);
  ctx.fillStyle = RED; ctx.fillRect(206, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('does not fit', 222, 467);
  ctx.strokeStyle = AMBER; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(326, 463); ctx.lineTo(352, 463); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillText('the budget', 358, 467);
  ctx.globalAlpha = 1;
}
