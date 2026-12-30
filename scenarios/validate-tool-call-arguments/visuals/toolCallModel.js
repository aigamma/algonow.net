// The lesson's animation, without a DOM: the same validate, run_checked, and
// run_unchecked as solution.py (and the practice answer's
// validate_with_optional), run on the same schema and five calls
// (python/fixtures/calls.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further sets of calls
// (python/fixtures/alternate-inputs.json), traced the same way in
// alternate-traces.json; refuse() turns away any set of calls the captions
// cannot state truthfully or the canvas has no room for.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// How Python names the type of a value that came out of JSON, and how it prints the value.
const pyType = (value) => (value === null ? 'NoneType' : (Array.isArray(value) ? 'list' : ({ string: 'str', boolean: 'bool', object: 'dict' }[typeof value] ?? (Number.isInteger(value) ? 'int' : 'float'))));
const pyNumber = (value) => (Number.isNaN(value) ? 'nan' : (value === Infinity ? 'inf' : (value === -Infinity ? '-inf' : String(value))));
export const pyRepr = (value) => (typeof value === 'string' ? `'${value}'` : (typeof value === 'boolean' ? (value ? 'True' : 'False') : (value === null ? 'None' : (typeof value === 'number' ? pyNumber(value) : JSON.stringify(value)))));

// validate from solution.py: every problem with the arguments of one call, as sentences.
export function validate(args, schema) {
  const problems = [];
  for (const name of Object.keys(schema).filter((key) => !(key in args)).sort()) problems.push(`missing argument: ${name}`);
  for (const name of Object.keys(args).filter((key) => !(key in schema)).sort()) problems.push(`unknown argument: ${name}`);
  for (const [name, rule] of Object.entries(schema)) {
    if (!(name in args)) continue;
    const value = args[name];
    if (rule.type === 'number') {
      if (typeof value !== 'number') problems.push(`${name} must be a number, got ${pyType(value)}`);       // a boolean is not a number here
      else if ('min' in rule && !(value >= rule.min)) problems.push(`${name} must be at least ${rule.min}, got ${pyNumber(value)}`);
      else if ('max' in rule && !(value <= rule.max)) problems.push(`${name} must be at most ${rule.max}, got ${pyNumber(value)}`);
    } else if (typeof value !== 'string') problems.push(`${name} must be text, got ${pyType(value)}`);
    else if ('one_of' in rule && !rule.one_of.includes(value)) problems.push(`${name} must be one of ${rule.one_of.join(', ')}; got ${pyRepr(value)}`);
  }
  return problems;
}

// refund from solution.py. It trusts its arguments, and an f-string writes text as it is and anything else as Python
// shows it: a ticket of None is "None".
const pyStr = (value) => (typeof value === 'string' ? value : pyRepr(value));
const refund = (args) => `refunded ${Number(args.amount).toFixed(2)} on ${pyStr(args.ticket_id)} (${pyStr(args.reason)})`;

// run_checked from solution.py: the tool runs only when the call has no problems.
export function runChecked(args, schema) {
  const problems = validate(args, schema);
  return problems.length ? { status: 'rejected', result: null, problems } : { status: 'done', result: refund(args), problems: [] };
}

// run_unchecked from solution.py: what shipped. This says what Python does with refund(**args): an
// argument that is missing or unexpected is a TypeError before the function runs; formatting text as a
// number is a ValueError; True and False are formatted as 1 and 0.
export function runUnchecked(args) {
  const parameters = ['ticket_id', 'amount', 'reason'];
  if (Object.keys(args).some((name) => !parameters.includes(name)) || parameters.some((name) => !(name in args))) return { outcome: 'crashed', detail: 'TypeError' };
  if (typeof args.amount === 'string') return { outcome: 'crashed', detail: 'ValueError' };
  if (typeof args.amount !== 'number' && typeof args.amount !== 'boolean') return { outcome: 'crashed', detail: 'TypeError' };
  return { outcome: 'done', detail: refund(args) };
}

// validate_with_optional from practice_answer.py.
export function validateWithOptional(args, schema) {
  const needed = Object.fromEntries(Object.entries(schema).filter(([name, rule]) => name in args || !rule.optional));
  return validate(args, needed);
}

// Which argument a sentence is about, and a few words for what is wrong with it.
export function nameAndTag(problem) {
  if (problem.startsWith('missing argument: ')) return [problem.slice(18), 'missing'];
  if (problem.startsWith('unknown argument: ')) return [problem.slice(18), 'unknown'];
  const [name, rest] = problem.split(' must be ');
  if (rest.startsWith('at least')) return [name, `under ${rest.split(' ')[2].replace(',', '')}`];
  if (rest.startsWith('at most')) return [name, `over ${rest.split(' ')[2].replace(',', '')}`];
  if (rest.startsWith('one of')) return [name, 'not allowed'];
  return [name, `${rest.split('got ')[1]}, not ${rest.startsWith('a number') ? 'a number' : 'text'}`];
}

export function buildTrace(data) {
  const { schema } = data;
  const calls = data.calls.map((args) => {
    const shipped = runUnchecked(args);
    const checked = runChecked(args, schema);
    return { args: Object.entries(args).map(([name, value]) => [name, pyRepr(value)]), shipped, checked, broken: [...new Set(checked.problems.map((problem) => nameAndTag(problem)[0]))].sort() };
  });
  const count = (test) => calls.filter(test).length;
  const optional = { ...schema, [data.practice.name]: data.practice.rule };
  // The practice answer's problems for the call without problems and for the call with several, the first and the
  // fourth of the lesson's calls, whose names the trace keeps.
  const group = groups({ calls });
  const practiceOf = (indexes) => (indexes.length ? validateWithOptional(data.calls[indexes[0]], optional) : null);
  const trace = {
    schema,
    calls,
    totals: { right: count((call) => call.shipped.outcome === 'done' && call.checked.status === 'done'), crashed: count((call) => call.shipped.outcome === 'crashed'),
      ranWrongly: count((call) => call.shipped.outcome === 'done' && call.checked.status === 'rejected'), rejected: count((call) => call.checked.status === 'rejected'),
      problems: calls.reduce((sum, call) => sum + call.checked.problems.length, 0) },
    practice: { first: practiceOf(group.valid), fourth: practiceOf(group.several) },
  };
  refuse(trace, data);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The calls, what shipped did
// with each, the call that is valid, the calls with one broken argument, the
// call with several problems, the totals, and the practice variation.
const DURATION = { intro: 3.2, shipped: 4.0, valid: 3.4, single: 4.4, several: 4.0, totals: 3.4, practice: 3.6 };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

// The last problem of the call with several, in a few words: what is wrong with the value of an argument.
function lastly(problem) {
  const [name, tag] = nameAndTag(problem);
  const an = /^[aeiou]/.test(name) ? 'an' : 'a';
  if (tag === 'not allowed') return `${an} ${name} that is not allowed`;
  if (tag.startsWith('under ') || tag.startsWith('over ')) return `${an} ${name} ${tag}`;
  return `${an} ${name} that is ${tag.split(', ')[1]}`;                   // not a number, or not text
}

// The calls of each checking beat, as indexes: no problems, one problem, more than one.
function groups(trace) {
  const of = (test) => trace.calls.map((call, index) => index).filter((index) => test(trace.calls[index].checked.problems.length));
  return { valid: of((count) => count === 0), single: of((count) => count === 1), several: of((count) => count > 1) };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { calls, totals } = trace;
  const group = groups(trace);
  const numbers = (indexes) => listed(indexes.map((index) => index + 1));
  const wrong = calls.filter((call) => call.shipped.outcome === 'done' && call.checked.status === 'rejected').map((call) => call.shipped.detail.split(' ')[1]);
  const single = group.single.map((index) => `Call ${index + 1}: ${calls[index].checked.problems[0]}`);
  const several = calls[group.several[0]];
  push('intro', `${calls.length} tool calls, as the model wrote them. The tool is refund, and it takes ${listed(Object.keys(trace.schema))}.`);
  push('shipped', `What shipped passed each call straight to the tool. ${totals.right} was right. ${totals.crashed} crashed. And ${totals.ranWrongly} ran that never should have: ${wrong.length === 1 ? 'a refund' : 'refunds'} of ${listed(wrong)}.`);
  push('valid', `Now check each call against the schema before anything runs. Call ${numbers(group.valid)} has every argument, of the right type and in range. No problems, so it runs.`);
  push('single', `Calls ${numbers(group.single)} each have one problem, and each is named. ${single.join('. ')}.`);
  const named = several.checked.problems;
  push('several', `Call ${numbers(group.several)} has ${named.length} problems, and ${named.length === 2 ? 'both' : 'all'} are named at once: ${named.slice(0, -1).join('; ')}; and ${lastly(named[named.length - 1])}.`);
  push('totals', `Checked first, ${calls.length - totals.rejected} call runs and ${totals.rejected} are rejected, with ${totals.problems} problems named in words the model can read and correct. Nothing crashes, and no refund is issued by mistake.`);
  push('practice', `Practice variation: let the schema mark an argument as optional. With an optional note, call ${numbers(group.several)} is down to ${many(trace.practice.fourth.length, 'problem', 'problems')}, and call ${numbers(group.valid)} still has ${trace.practice.first.length === 0 ? 'none' : trace.practice.first.length}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Motion, in seconds from the start of a step. The model writes each call out, argument after argument, at one
// speed. What shipped sends each call straight to the tool: a token travels from the call to the column of what
// shipped, and the outcome is written where it lands. The check sweeps along the arguments of a call, outlining
// each in green or red as it passes, and the few words of a problem drop out underneath; where an argument is
// missing, the boxes first make room for it. Only a call without problems then travels on to run. The lines at
// the bottom drop into place.
const TYPE_AT = 0.3, TYPE_STEP = 0.45, TYPE_SPEED = 80;                      // characters a second
const SEND_AT = 0.2, SEND_STEP = 0.7, SEND_FOR = 0.45, SAY_FOR = 0.35;
const CHECK_AT = 0.15, CHECK_STEP = 1.1, ROOM_FOR = 0.35, CHIP_FOR = 0.22, RUN_FOR = 0.5, VERDICT_FOR = 0.3;
export const TAG_FOR = 0.25, DROP = 8, TOKEN = 10;

// The drawable state at `elapsed` seconds: which calls are on show, what
// shipped has done with each, which have been checked, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const group = groups(trace);
  const shownCalls = beatIndex > 0 ? trace.calls.length : (local >= 0.3 ? Math.min(trace.calls.length, Math.floor((local - 0.3) / 0.45) + 1) : 0);
  const calls = trace.calls.map((call, index) => {
    let checked = 0;
    const chips = chipsOf(call, trace.schema);
    // When the model writes the call, when what shipped sends it, and when the check reaches it.
    const chars = chips.filter((chip) => chip.shown !== null).reduce((sum, chip) => sum + `${chip.name} ${chip.shown}`.length, 0);
    const missing = chips.some((chip) => chip.shown === null);
    const kind = ['valid', 'single', 'several'].find((name) => group[name].includes(index));
    const scanAt = CHECK_AT + group[kind].indexOf(index) * CHECK_STEP;
    const sweepAt = scanAt + (missing ? ROOM_FOR : 0);
    const sweepFor = chips.length * CHIP_FOR;
    const runs = call.checked.status === 'done';
    checked = state(kind, sweepAt + sweepFor + (runs ? RUN_FOR : 0), VERDICT_FOR);
    return { number: index + 1, shown: index < shownCalls, chips, checked,
      typed: state('intro', TYPE_AT + index * TYPE_STEP, chars / TYPE_SPEED) * chars,
      sent: state('shipped', SEND_AT + index * SEND_STEP, SEND_FOR),
      room: missing ? state(kind, scanAt, ROOM_FOR) : 1,
      swept: state(kind, sweepAt, sweepFor + TAG_FOR) * (sweepFor + TAG_FOR), sweepFor,
      ran: runs ? state(kind, sweepAt + sweepFor, RUN_FOR) : 0,
      shipped: { ...call.shipped, alpha: state('shipped', SEND_AT + index * SEND_STEP + SEND_FOR, SAY_FOR), wrong: call.shipped.outcome === 'done' && call.checked.status === 'rejected' },
      status: call.checked.status, problems: call.checked.problems.length };
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, calls, totals: trace.totals,
    totalsAlpha: state('totals', 0.5, 0.7), practice: finished ? 1 : state('practice', 0.6, 0.7), practiceTrace: trace.practice, finished,
    practiceCalls: { valid: group.valid[0] + 1, several: group.several[0] + 1 } };
}

// The arguments of a call as boxes: those of the schema in its order, given or missing, and then the ones the schema
// does not know, each with the few words of its problem.
export function chipsOf(call, schema) {
  const tags = Object.fromEntries(call.checked.problems.map(nameAndTag));
  const given = Object.fromEntries(call.args);
  const chips = Object.keys(schema).filter((name) => name in given || tags[name] === 'missing').map((name) => ({ name, shown: given[name] ?? null, tag: tags[name] ?? null }));
  for (const [name, shown] of call.args) if (!(name in schema)) chips.push({ name, shown, tag: tags[name] ?? null });
  return chips;
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
export const ROW_Y = 78, ROW_H = 54, CHIP_X = 86, CHIP_H = 22, CHAR = 6.3;
export const SHIPPED_X = 598, CHECKED_X = 772;

// Where the boxes of a call stand: in the order of the schema, then the arguments it does not know. A missing
// argument has a place only once the check has made room for it (room from 0 to 1).
export function boxesOf(call, room = 1) {
  let after = CHIP_X;                 // every argument of the schema in its place
  let before = CHIP_X;                // without the missing ones
  return call.chips.map((chip) => {
    const missing = chip.shown === null;
    const text = missing ? chip.name : `${chip.name} ${chip.shown}`;
    const width = text.length * CHAR + 14;
    const box = { chip, text, width, missing, x: lerp(before, after, ease(room)) };
    after += width + 8;
    if (!missing) before += width + 8;
    return box;
  });
}
// Where the sweep of the check starts and stops along a call, and the seconds into the sweep when it has passed a box.
export const sweepOf = (boxes) => [CHIP_X - 4, boxes[boxes.length - 1].x + boxes[boxes.length - 1].width + 4];
export const passedAt = (box, boxes, sweepFor) => { const [start, stop] = sweepOf(boxes); return ((box.x + box.width - start) / (stop - start)) * sweepFor; };
export const endOf = (boxes) => Math.max(...boxes.filter((box) => !box.missing).map((box) => box.x + box.width));

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawCall(ctx, call, y) {
  if (!call.shown) return;
  label(ctx, `call ${call.number}`, LEFT, y + 15, INK, 12);
  const boxes = boxesOf(call, call.room);
  const [start, stop] = sweepOf(boxes);
  let typed = call.typed;
  for (const box of boxes) {
    const { chip, text, width, missing, x } = box;
    const passed = passedAt(box, boxes, call.sweepFor);
    const decided = call.swept > 0 && call.swept >= passed;
    let chars = text.length;
    if (missing) {
      if (!decided) continue;                               // a missing argument only shows once the check has found it
    } else {
      chars = Math.min(text.length, typed);                 // the model writes its arguments out one after another
      typed -= text.length;
      if (chars <= 0) continue;
      ctx.fillStyle = CELL;
      ctx.fillRect(x, y, chars * CHAR + 14, CHIP_H);
    }
    ctx.strokeStyle = decided ? (chip.tag ? RED : GREEN) : LINE;
    if (missing) ctx.setLineDash([4, 3]);
    ctx.strokeRect(x + 0.5, y + 0.5, chars * CHAR + 13, CHIP_H - 1);
    ctx.setLineDash([]);
    label(ctx, text.slice(0, Math.floor(chars)), x + 7, y + 15, missing ? RED : INK);
    if (chip.tag && decided) {
      // The few words of the problem drop out of the box once the check has passed it.
      const shown = clamp01((call.swept - passed) / TAG_FOR);
      ctx.globalAlpha = shown;
      label(ctx, chip.tag, x + 2, y + 36 - DROP * (1 - ease(shown)), RED);
      ctx.globalAlpha = 1;
    }
  }
  // The sweep of the check, and the tokens of a call on its way to the tool: as shipped, and once checked.
  ctx.fillStyle = INK;
  const sweep = clamp01(call.swept / call.sweepFor);
  if (call.swept > 0 && sweep < 1) ctx.fillRect(lerp(start, stop, sweep) - 1, y - 4, 2, CHIP_H + 8);
  const from = endOf(boxes) + 8;
  if (call.sent > 0 && call.sent < 1) ctx.fillRect(lerp(from, SHIPPED_X - 4 - TOKEN, ease(call.sent)), y + 6, TOKEN, TOKEN);
  if (call.ran > 0 && call.ran < 1) ctx.fillRect(lerp(from, CHECKED_X - 4 - TOKEN, ease(call.ran)), y + 19, TOKEN, TOKEN);
  if (call.shipped.alpha > 0) {
    ctx.globalAlpha = call.shipped.alpha;
    const crashed = call.shipped.outcome === 'crashed';
    const text = crashed ? `crashed: ${call.shipped.detail}` : call.shipped.detail.split(' on ')[0];
    label(ctx, text, SHIPPED_X, y + 15, crashed ? RED : (call.shipped.wrong ? AMBER : INK));
    if (call.shipped.wrong) label(ctx, 'ran, and never should have', SHIPPED_X, y + 36, AMBER);
    ctx.globalAlpha = 1;
  }
  if (call.checked > 0) {
    ctx.globalAlpha = call.checked;
    label(ctx, call.status === 'done' ? 'runs' : `rejected: ${call.problems}`, CHECKED_X, y + 15, call.status === 'done' ? GREEN : RED);
    ctx.globalAlpha = 1;
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'check the arguments of a tool call before the tool runs', LEFT, 36, INK, 13);
  label(ctx, 'the arguments, as the model wrote them', CHIP_X, ROW_Y - 14);
  label(ctx, 'what shipped did', SHIPPED_X, ROW_Y - 14);
  label(ctx, 'checked first', CHECKED_X, ROW_Y - 14);
  scene.calls.forEach((call, index) => drawCall(ctx, call, ROW_Y + index * ROW_H));

  const say = (alpha, text, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, LEFT, y, color);
    ctx.globalAlpha = 1;
  };
  const { totals } = scene;
  const baseY = ROW_Y + scene.calls.length * ROW_H + 8;
  const drop = (alpha) => DROP * (1 - ease(alpha));
  say(scene.totalsAlpha, `what shipped: ${totals.right} right, ${totals.crashed} crashed, ${totals.ranWrongly} ran that never should have`, baseY - drop(scene.totalsAlpha), AMBER);
  say(scene.totalsAlpha, `checked first: ${scene.calls.length - totals.rejected} runs, ${totals.rejected} rejected, ${totals.problems} problems named for the model`, baseY + 18 - drop(scene.totalsAlpha), GREEN);
  const { valid, several } = scene.practiceCalls;
  say(scene.practice, `practice: with an optional note, call ${several} has ${many(scene.practiceTrace.fourth.length, 'problem', 'problems')}, not ${scene.calls[several - 1].problems}, and call ${valid} still has ${scene.practiceTrace.first.length}`, baseY + 36 - drop(scene.practice), AMBER);

  // The key.
  ctx.strokeStyle = GREEN; ctx.strokeRect(LEFT + 0.5, 432.5, 17, 12);
  ctx.strokeStyle = RED; ctx.strokeRect(300.5, 432.5, 17, 12);
  ctx.setLineDash([4, 3]); ctx.strokeRect(LEFT + 0.5, 456.5, 17, 12); ctx.setLineDash([]);
  label(ctx, 'an argument that passes the check', LEFT + 26, 443);
  label(ctx, 'an argument with a problem, named underneath', 326, 443);
  label(ctx, 'an argument that is missing', LEFT + 26, 467);
  label(ctx, 'amber: the tool ran on a call that has a problem', 326, 467, AMBER);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ limits

// The captions state what the lesson's calls show, and the canvas has room for so much: refuse() turns away, with the
// reason, any set of calls the figure cannot draw truthfully. The schema and the practice's optional note are the
// lesson's: the figure draws neither, so the problems it names are clear only against the schema the lesson shows.
// Four or five calls: more run the lines at the bottom into the key, and fewer cannot hold the calls the captions
// name. Values that Python and this port write alike (text of plain ASCII without a quote mark or a backslash,
// numbers in whole cents under a million, true, false and null, and no list or dict) under names of up to twelve
// small letters, digits and underscores. Exactly one call without problems, two or more with one problem each, and
// exactly one with several, which gives a note, so that the practice leaves it with one problem fewer, and whose last
// problem is about the value of an argument, which the captions sum up in a few words. What shipped runs at least one
// call that has a problem. In every row the boxes, once room is made for a missing argument, and the words under them
// stay clear of the column of what shipped, the words apart from each other, and the token of what shipped has room
// to be seen on its way. No caption is read faster than sixty characters a second. Then the rest needs no check of its
// own: the call without problems is the one that was right, so "1 was right"; the call with several gives a note,
// which the tool does not take, so at least one call crashed; three or more calls are rejected; the call without
// problems gives no note, so the practice leaves it with none; and with its boxes inside the row, every call is
// written, sent and checked well inside its step.
export const EM = 0.62;                      // a character of the monospace fonts the figure names is at most this wide
export const ROOM_TO = SHIPPED_X - 8, TRAVEL = 40, APART = 6;
const LESSON_SCHEMA = { ticket_id: { type: 'text' }, amount: { type: 'number', min: 0.01, max: 500 }, reason: { type: 'text', one_of: ['duplicate', 'damaged', 'late'] } };
const OPTIONAL_NOTE = { name: 'note', rule: { type: 'text', optional: true } };
const exact = (value, scale) => Math.abs(value * scale - Math.round(value * scale)) < 1e-6;
const plain = (text) => /^[ -~]*$/.test(text) && !/['\\]/.test(text);
const writable = (value) => (typeof value === 'string' ? plain(value) : (typeof value === 'number' ? Math.abs(value) < 1e6 && exact(value, 100) : typeof value === 'boolean' || value === null));

function refuse(trace, data) {
  const fail = (why) => { throw new Error(`these calls cannot be drawn truthfully: ${why}`); };
  if (JSON.stringify(trace.schema) !== JSON.stringify(LESSON_SCHEMA)) fail("the schema is not the lesson's: the figure does not draw it, so the problems it names are clear only against the schema the lesson shows");
  if (JSON.stringify(data.practice) !== JSON.stringify(OPTIONAL_NOTE)) fail(`the practice makes ${JSON.stringify(data.practice.name)} optional as ${JSON.stringify(data.practice.rule)}: the captions and the practice line say an optional note`);
  const { calls } = trace;
  if (calls.length < 4 || calls.length > 5) fail(`${many(calls.length, 'call is', 'calls are')} drawn: the rows hold five, and four is the fewest that hold a call without problems, two with one and one with several`);
  data.calls.forEach((args, index) => {
    for (const [name, value] of Object.entries(args)) {
      if (!/^[a-z][a-z0-9_]{0,11}$/.test(name)) fail(`call ${index + 1} names an argument ${JSON.stringify(name)}: the figure writes names of up to twelve small letters, digits and underscores`);
      if (!writable(value)) fail(`call ${index + 1} gives ${name} the value ${JSON.stringify(value)}: Python and this port write alike only text of plain ASCII without a quote mark or a backslash, numbers in whole cents under a million, true, false and null`);
    }
  });
  const group = groups(trace);
  if (group.valid.length !== 1) fail(`${group.valid.length} of the calls have no problems: the captions say one call has every argument and runs`);
  if (group.single.length < 2) fail(`${group.single.length} of the calls have one problem: the captions say two or more each have one`);
  if (group.several.length !== 1) fail(`${group.several.length} of the calls have more than one problem: the captions name the problems of one call at once`);
  const named = calls[group.several[0]].checked.problems;
  const number = group.several[0] + 1;
  if (trace.practice.fourth.length !== named.length - 1) fail(`with an optional note call ${number} has ${many(trace.practice.fourth.length, 'problem', 'problems')}, and without one ${named.length}: the practice says one fewer`);
  const last = named[named.length - 1];
  if (['missing', 'unknown'].includes(nameAndTag(last)[1])) fail(`the last problem of call ${number} is "${last}": the captions sum it up as the value of an argument that is wrong`);
  if (trace.totals.ranWrongly === 0) fail('what shipped ran no call that has a problem: the captions say it ran refunds it never should have');
  calls.forEach((call, index) => {
    const chips = chipsOf(call, trace.schema);
    const boxes = boxesOf({ chips }, 1);
    const reach = Math.max(...boxes.map((box) => box.x + box.width));
    if (reach > ROOM_TO) fail(`the arguments of call ${index + 1} reach ${reach.toFixed(1)} px: the column of what shipped starts at ${SHIPPED_X}`);
    const travel = SHIPPED_X - 4 - TOKEN - (endOf(boxesOf({ chips }, 0)) + 8);
    if (travel < TRAVEL) fail(`the token of call ${index + 1} has ${travel.toFixed(1)} px to travel to what shipped: it needs ${TRAVEL} to be seen on its way`);
    const words = boxes.filter((box) => box.chip.tag).map((box) => ({ tag: box.chip.tag, left: box.x + 2, right: box.x + 2 + box.chip.tag.length * 10.5 * EM }));
    words.forEach((word, place) => {
      const next = words[place + 1];
      if (next && word.right + APART > next.left) fail(`under call ${index + 1} the words "${word.tag}" end at ${word.right.toFixed(1)} px and "${next.tag}" begin at ${next.left.toFixed(1)}: they run together`);
    });
    if (words.length && words[words.length - 1].right > ROOM_TO) fail(`under call ${index + 1} the words "${words[words.length - 1].tag}" reach ${words[words.length - 1].right.toFixed(1)} px: the column of what shipped starts at ${SHIPPED_X}`);
  });
  for (const beat of buildTimeline(trace).beats) {
    const pace = beat.caption.length / beat.duration;
    if (pace > 60) fail(`the ${beat.kind} caption is read at ${pace.toFixed(1)} characters a second: the figure allows sixty`);
  }
}
