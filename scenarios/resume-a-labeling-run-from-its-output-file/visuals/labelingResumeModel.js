// The lesson's animation, without a DOM: the same teacher stand-in,
// label_all_shipped, finished, and label_all as solution.py (and the practice
// answer's finished_by), run on the same prompts
// (python/fixtures/prompts.json), with a string in place of the output file,
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions on real files, so the picture cannot drift. After each rest
// the figure replays two further labeling jobs, and buildTrace refuses any
// prompts it cannot draw truthfully.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// A record as Python's json.dumps writes it: one line of the output file.
export const lineOf = (id, label) => `{"id": "${id}", "label": "${label}"}`;

// The stand-in for the paid model: the first rule whose word is in the text decides.
export function teacherLabel(text, words) {
  const lowered = text.toLowerCase();
  for (const [word, label] of words) if (lowered.includes(word)) return label;
  return 'other';
}

// finished: the label of every id with a complete record, the lines that are
// no record, and whether the text ends with a whole line. With a teacher
// named, only its records count (finished_by of the practice answer).
export function finished(text, teacher) {
  const labels = {};
  let broken = 0;
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    let record;
    try { record = JSON.parse(line); } catch { broken += 1; continue; }
    const whole = record !== null && typeof record === 'object' && !Array.isArray(record) && 'id' in record && 'label' in record;
    if (!whole) broken += 1;
    else if (teacher === undefined || (record.teacher ?? null) === teacher) labels[record.id] = record.label;
  }
  return { labels, broken, whole: text === '' || text.endsWith('\n') };
}

// label_all_shipped: label everything, then write the file. A kill during call `killAt` leaves the file as it was.
export function runShipped(prompts, file, killAt, words) {
  const rows = [];
  let calls = 0;
  for (const prompt of prompts) {
    calls += 1;
    if (calls === killAt) return { calls, file, killed: true, asked: prompts.slice(0, calls).map((entry) => entry.id) };
    rows.push(lineOf(prompt.id, teacherLabel(prompt.text, words)));
  }
  return { calls, file: rows.map((row) => `${row}\n`).join(''), killed: false, asked: prompts.map((entry) => entry.id) };
}

// label_all: read the file, ask only for what it does not have, and write every label as it arrives.
export function runRule(prompts, file, killAt, words) {
  const before = finished(file);
  let text = before.whole ? file : `${file}\n`;
  let calls = 0;
  const asked = [];
  for (const prompt of prompts) {
    if (prompt.id in before.labels) continue;
    calls += 1;
    asked.push(prompt.id);
    if (calls === killAt) return { calls, file: text, killed: true, asked, found: Object.keys(before.labels).length };
    text += `${lineOf(prompt.id, teacherLabel(prompt.text, words))}\n`;
  }
  return { calls, file: text, killed: false, asked, found: Object.keys(before.labels).length };
}

// ------------------------------------------------------------------ limits

// The figure draws any job whose steps it can tell truthfully and whose picture fits: the lesson's own and two further
// jobs (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is refused here, with
// the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these prompts cannot be drawn truthfully: ';
export const FIELDS = ['prompts', 'words', 'killedAt', 'cut', 'practice'];
export const FEWEST = 4;                 // the kill comes during call 3 or later, and the next run with the rule asks for two prompts or more
export const MOST = 8;                   // the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976
export const FIRST_KILL = 3;             // as shipped the calls before the kill are paid for twice: two or more, as the captions count them
export const LATEST_KILL = 6;            // the note after the line the kill cut off ends at 825.1 px after call 6, and at 915.1 after call 7
export const RIGHT = 886;                // the right edge of the tiles, where the eighth ends: every text ends within it
export const LONGEST_LINE = 136;         // the line of the practice, written from 28 px: 136 characters end at 884.8, and 137 at 891.1
export const PACE = 60;                  // characters a second at most: a caption is read at a reading pace

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const shown = (value) => JSON.stringify(value) ?? String(value);
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const ID = /^[A-Za-z][A-Za-z0-9]{0,11}$/;
const TEXT = /^[\x20-\x7e]+$/;
const WORD = /^[a-z]+(?: [a-z]+)*$/;
const LABEL = /^[a-z]{1,12}$/;
// A line of the practice: a record as json.dumps writes it, with an id, a label, and the teacher t1 or t2 or none.
const RECORD = /^\{"id": "([A-Za-z][A-Za-z0-9]*)", "label": "[a-z]+"(?:, "teacher": "(t[12])")?\}$/;
// The start of such a record, cut before its end: each piece of a record in turn, each but the first only after the
// whole of the one before it, and the record stopped anywhere before its closing brace.
const PIECES = [...'{"id": "', '[A-Za-z][A-Za-z0-9]*', ...'", "label": "', '[a-z]+', ...'", "teacher": "', 't', '[12]', '"']
  .map((piece) => (piece === '{' ? '\\{' : piece));
const CUT_RECORD = new RegExp(`^${PIECES.reduceRight((rest, piece) => `(?:${piece}${rest})?`, '')}$`);
export const isCutRecord = (line) => line.length > 0 && CUT_RECORD.test(line);

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${and(FIELDS)}`);
  const { prompts, words, killedAt, cut, practice } = data;
  if (!(Array.isArray(prompts) && prompts.length >= FEWEST && prompts.length <= MOST)) {
    cannotDraw(`${Array.isArray(prompts) ? `there ${prompts.length === 1 ? 'is' : 'are'} ${plural(prompts.length, 'prompt')}` : `the prompts are ${shown(prompts)}`}: a list of ${FEWEST} to ${MOST}, as the first run is killed during call ${FIRST_KILL} or later and the next run with the rule asks for two prompts or more, and the rows have room for ${MOST} tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900`);
  }
  const odd = prompts.findIndex((prompt) => !keyed(prompt, ['id', 'text']));
  if (odd >= 0) cannotDraw(`prompt ${odd + 1} is ${shown(prompts[odd])}: exactly an id and a text`);
  const unnamed = prompts.findIndex(({ id }) => !(typeof id === 'string' && ID.test(id) && !(id in {})));
  if (unnamed >= 0) {
    cannotDraw(`the id of prompt ${unnamed + 1} is ${shown(prompts[unnamed].id)}: 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read`);
  }
  const ids = prompts.map(({ id }) => id);
  const twice = ids.find((id, place) => ids.indexOf(id) !== place);
  if (twice !== undefined) cannotDraw(`the id ${twice} is given twice: once each, as the run asks for each id that the file does not have`);
  const untold = prompts.findIndex(({ text }) => !(typeof text === 'string' && TEXT.test(text)));
  if (untold >= 0) cannotDraw(`the text of prompt ${untold + 1} is ${shown(prompts[untold].text)}: 1 or more printable ASCII characters, as the stand-in reads the text in small letters, which JavaScript and Python write alike for these`);
  if (!(Array.isArray(words) && words.every((rule) => Array.isArray(rule) && rule.length === 2))) {
    cannotDraw(`the words are ${shown(words)}: a list of rules, each a list of a word and a label`);
  }
  const unworded = words.findIndex(([word]) => !(typeof word === 'string' && WORD.test(word)));
  if (unworded >= 0) cannotDraw(`the word of rule ${unworded + 1} is ${shown(words[unworded][0])}: small letters, with a space between two words, as the stand-in looks for it in the text in small letters`);
  const unlabeled = words.findIndex(([, label]) => !(typeof label === 'string' && LABEL.test(label)));
  if (unlabeled >= 0) cannotDraw(`the label of rule ${unlabeled + 1} is ${shown(words[unlabeled][1])}: 1 to 12 small letters, as it is written on a tile, 84 px wide, 4 px clear of each side, and in each record as json.dumps writes it`);
  if (!(Number.isInteger(killedAt) && killedAt >= FIRST_KILL && killedAt <= prompts.length - 1)) {
    cannotDraw(`the kill comes during call ${shown(killedAt)}: a whole number from ${FIRST_KILL} to ${prompts.length - 1}, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last`);
  }
  if (killedAt > LATEST_KILL) cannotDraw(`the kill comes during call ${killedAt}: at most ${LATEST_KILL}, as the note "counts as nothing" stands in the file after the line the kill cut off, 6 px into the tile after it, and after call 6 it ends at 825.1 px, and after call 7 at 915.1, past the canvas at 900`);
  const killed = prompts[killedAt - 1];
  const record = lineOf(killed.id, teacherLabel(killed.text, words));
  if (!(typeof cut === 'string' && cut.length > 0 && cut.length < record.length && record.startsWith(cut))) {
    cannotDraw(`the cut line is ${shown(cut)}: the start of the record of the call the kill came in, ${record}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call`);
  }
  if (!keyed(practice, ['lines'])) cannotDraw(`the practice is ${shown(practice)}: exactly the lines of a file`);
  const { lines } = practice;
  if (!(Array.isArray(lines) && lines.length > 0 && lines.every((line, place) => typeof line === 'string' && (RECORD.test(line) || (place === lines.length - 1 && isCutRecord(line)))))) {
    cannotDraw(`the lines of the practice are ${shown(lines)}: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike`);
  }
  const records = lines.map((line) => RECORD.exec(line) ?? []);
  const teachers = records.map((match) => match[2] ?? null);
  const newer = [...new Set(records.filter((match) => match[2] === 't2').map((match) => match[1]))];
  if (!(teachers.includes('t1') && teachers.includes('t2') && teachers.lastIndexOf('t1') < teachers.indexOf('t2') && newer.length >= 2)) {
    cannotDraw(`the records of the practice name the teachers ${teachers.map((name) => name ?? 'none').join(' ')}, and those of t2 the ids ${and(newer) || 'none'}: records of t1 and then of t2, and of two ids or more for t2, as the caption says that a newer teacher takes over, and names the records of each, those of t2 in the plural`);
  }
}

// The line of the practice at the foot, which grows with the ids of the records of t2, written by one function for the
// drawing and for the limits. It joins the ids as the captions join them: with commas, and the last with and.
export const practiceLineOf = (practice) => `practice: of the records of two teachers, only those of the named one count: ${and(Object.keys(practice.t2))} for t2`;

// Every text ends within the right edge of the tiles, and every caption is read at a reading pace.
function refuseTrace(trace) {
  const line = practiceLineOf(trace.practice);
  if (line.length > LONGEST_LINE) cannotDraw(`the line of the practice has ${line.length} characters: at most ${LONGEST_LINE}, which written from 28 px end at 884.8, within the right edge of the tiles at ${RIGHT}`);
  const { beats } = buildTimeline(trace);
  const hurried = beats.findIndex((beat) => beat.caption.length / beat.duration > PACE);
  if (hurried >= 0) {
    cannotDraw(`the caption of step ${hurried + 1} has ${beats[hurried].caption.length} characters for ${beats[hurried].duration} seconds: at most ${PACE} a second, as a caption is read at a reading pace`);
  }
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refuseTrace(trace);
  return trace;
}

function traceOf(data) {
  const { prompts, words, killedAt, cut, practice } = data;
  const oldFirst = runShipped(prompts, '', killedAt, words);
  const oldBetween = finished(oldFirst.file);
  const oldSecond = runShipped(prompts, oldFirst.file, 0, words);
  const oldAfter = finished(oldSecond.file);
  const newFirst = runRule(prompts, '', killedAt, words);
  const cutFile = newFirst.file + cut;
  const newBetween = finished(cutFile);
  const newSecond = runRule(prompts, cutFile, 0, words);
  const newAfter = finished(newSecond.file);
  const count = (labels) => Object.keys(labels).length;
  const practiceText = practice.lines.join('\n');
  const t2 = finished(practiceText, 't2');
  return {
    prompts: prompts.map((prompt) => ({ id: prompt.id, text: prompt.text, label: newAfter.labels[prompt.id] })),
    killedAt,
    cut,
    shipped: { first: { calls: oldFirst.calls, labels: count(oldBetween.labels) }, second: { calls: oldSecond.calls, labels: count(oldAfter.labels) },
      calls: oldFirst.calls + oldSecond.calls, twice: oldFirst.calls + oldSecond.calls - count(oldAfter.labels) - 1 },
    rule: { first: { calls: newFirst.calls, labels: Object.keys(newBetween.labels), broken: newBetween.broken, whole: newBetween.whole },
      second: { calls: newSecond.calls, asked: newSecond.asked, labels: count(newAfter.labels), broken: newAfter.broken, whole: newAfter.whole },
      calls: newFirst.calls + newSecond.calls, twice: newFirst.calls + newSecond.calls - count(newAfter.labels) - 1,
      lines: newSecond.file.split('\n').slice(0, -1) },
    practice: { t1: finished(practiceText, 't1').labels, t2: t2.labels, broken: t2.broken, whole: t2.whole },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The prompts, the run that
// shipped and its kill, the run after it, the same kill with the rule, what
// the next run reads, what it asks for, the totals, and the practice variation.
const DURATION = { intro: 4.0, shippedKilled: 4.4, shippedAgain: 4.4, ruleKilled: 4.6, ruleRead: 4.2, ruleAgain: 4.4, totals: 4.0, practice: 4.4 };
const DROP_FOR = 0.5;            // seconds a call, or a prompt, takes to drop into its row

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { prompts, killedAt, shipped, rule, practice } = trace;
  push('intro', `${prompts.length} prompts go to a teacher that is paid for every call. The first run of the job is killed during call ${killedAt}.`);
  push('shippedKilled', `As shipped, the labels are kept in memory until the run is done. It is killed during call ${shipped.first.calls}, and the file has ${shipped.first.labels} labels.`);
  push('shippedAgain', `The next run starts from the first prompt: ${shipped.second.calls} calls. That makes ${shipped.calls} calls for ${shipped.second.labels} labels, and ${shipped.twice} labels paid for twice.`);
  push('ruleKilled', `With the rule, every label is written as it arrives. The same kill leaves ${rule.first.labels.length} labels in the file, and half a line.`);
  push('ruleRead', `The next run reads the file first. It finds ${rule.first.labels.length} labels, and ${rule.first.broken} line that is no record, which counts as nothing.`);
  push('ruleAgain', `So it asks for ${and(rule.second.asked)} only: ${rule.second.calls} calls. That makes ${rule.calls} calls for ${rule.second.labels} labels, and ${rule.twice} paid for twice.`);
  push('totals', `The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and twice as shipped.`);
  push('practice', `Practice variation: a newer teacher takes over, and only its records count. For t2 those are ${and(Object.keys(practice.t2))}, and for t1 ${and(Object.keys(practice.t1))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: for each of the two ways, which
// calls of each run are on show and which lines the file has, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { prompts, killedAt, shipped, rule } = trace;
  const kept = rule.first.labels;                 // the ids that the file has after the kill
  const each = 0.42;                              // seconds from one call to the next
  const fall = 0.45;                              // seconds a line takes to fall into the file
  // A call slot: what happened to this prompt in this run, and how far it is on show.
  const calls = (kind, asked, killedPlace, from) => prompts.map((prompt, place) => {
    const order = asked.indexOf(prompt.id);
    const what = order < 0 ? 'none' : (place === killedPlace ? 'killed' : 'asked');
    return { id: prompt.id, what, shown: order < 0 ? 0 : state(kind, from + order * each, 0.3), drop: order < 0 ? 0 : state(kind, from + order * each, DROP_FOR) };
  });
  const firstAsked = prompts.slice(0, killedAt).map((prompt) => prompt.id);
  const everyId = prompts.map((prompt) => prompt.id);
  // A line of the file: the label of this prompt, and how far it is on show.
  // `fallFor`: how far it has fallen into the file from the row above it, the call it came from.
  const lines = (shownFor, fallFor = () => 1) => prompts.map((prompt, place) => ({ id: prompt.id, label: prompt.label, shown: shownFor(prompt.id, place), fall: fallFor(prompt.id, place) }));
  const writtenAt = 0.3 + prompts.length * each + 0.2;      // as shipped, the file is written when the second run is done
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, killedAt, counts: { shipped, rule }, practice: trace.practice,
    prompts: prompts.map((prompt, place) => ({ ...prompt, shown: state('intro', 0.4 + place * 0.25, 0.3), drop: state('intro', 0.4 + place * 0.25, DROP_FOR) })),
    shipped: {
      first: calls('shippedKilled', firstAsked, killedAt - 1, 0.5),
      between: lines(() => 0),
      empty: state('shippedKilled', 0.5 + killedAt * each + 0.3, 0.4),
      second: calls('shippedAgain', everyId, -1, 0.3),
      after: lines(() => state('shippedAgain', writtenAt, 0.4), () => state('shippedAgain', writtenAt, fall)),
    },
    rule: {
      first: calls('ruleKilled', firstAsked, killedAt - 1, 0.5),
      between: lines((id, place) => (kept.includes(id) ? state('ruleKilled', 0.5 + place * each + 0.3, 0.12) : 0),
        (id, place) => (kept.includes(id) ? state('ruleKilled', 0.5 + place * each + 0.3, fall) : 0)),
      cut: state('ruleKilled', 0.5 + killedAt * each + 0.3, 0.4),
      cutFall: state('ruleKilled', 0.5 + killedAt * each + 0.3, fall),
      found: prompts.map((prompt, place) => ({ id: prompt.id, has: kept.includes(prompt.id), shown: kept.includes(prompt.id) ? state('ruleRead', 0.5 + place * 0.3, 0.3) : 0,
        fall: kept.includes(prompt.id) ? state('ruleRead', 0.5 + place * 0.3, fall) : 0 })),
      nothing: state('ruleRead', 0.5 + kept.length * 0.3 + 0.5, 0.4),
      second: calls('ruleAgain', rule.second.asked, -1, 0.4),
      after: lines((id) => (kept.includes(id) ? state('ruleRead', 0.2, 0.3) : state('ruleAgain', 0.4 + rule.second.asked.indexOf(id) * each + 0.3, 0.12)),
        (id) => (kept.includes(id) ? 1 : state('ruleAgain', 0.4 + rule.second.asked.indexOf(id) * each + 0.3, fall))),
    },
    shippedLine: state('shippedAgain', 0.3 + everyId.length * each + 0.7, 0.4),
    ruleLine: state('ruleAgain', 0.4 + rule.second.asked.length * each + 0.7, 0.4),
    totalsLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.5, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, X0 = 172, STEP = 90, TILE = 84, ROW_H = 22;
export const DROP = 12;                 // a call, or a prompt, drops into its row from this far above
export const ROWS = { prompts: 56, shipped: { first: 118, between: 144, second: 170, after: 196 }, rule: { first: 252, between: 278, second: 304, after: 330 } };

export const tileX = (place) => X0 + place * STEP;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function tile(ctx, x, y, text, alpha, band, color = INK) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = CELL;
  ctx.fillRect(x, y, TILE, ROW_H);
  if (band) {
    ctx.fillStyle = band;
    ctx.fillRect(x, y, 4, ROW_H);
  }
  label(ctx, text, x + TILE / 2, y + 15, color, 10.5, 'center');
  ctx.globalAlpha = 1;
}

function outlined(ctx, x, y, text, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, TILE - 2, ROW_H - 2);
  ctx.lineWidth = 1;
  label(ctx, text, x + TILE / 2, y + 15, RED, 10.5, 'center');
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  label(ctx, 'two runs of a labeling job, and what the file holds between them', LEFT, 30, INK, 13);

  say(scene.prompts[0].shown, 'prompt', LEFT, ROWS.prompts + 15, INK);
  scene.prompts.forEach((prompt, place) => tile(ctx, tileX(place), ROWS.prompts - DROP * (1 - ease(prompt.drop)), prompt.id, prompt.shown, null));

  // One way of running the job: the calls of the first run, the file after it, the calls of the second run, the file at the end.
  const panel = (way, rows, color, name) => {
    const started = Math.max(...way.first.map((entry) => entry.shown));
    say(started, name, LEFT, rows.first - 12, color);
    say(started, 'run 1 asks', LEFT + 12, rows.first + 15, DIM);
    say(started, 'file after it', LEFT + 12, rows.between + 15, DIM);
    const again = Math.max(...way.second.map((entry) => entry.shown), way.found ? Math.max(...way.found.map((entry) => entry.shown)) : 0);
    say(again, 'run 2 asks', LEFT + 12, rows.second + 15, DIM);
    say(again, 'file after it', LEFT + 12, rows.after + 15, DIM);
    const dropped = (entry, row) => row - DROP * (1 - ease(entry.drop));
    way.first.forEach((entry, place) => {
      if (entry.what === 'killed') outlined(ctx, tileX(place), dropped(entry, rows.first), 'killed', entry.shown);
      else if (entry.what === 'asked') tile(ctx, tileX(place), dropped(entry, rows.first), 'asked', entry.shown, color);
    });
    // A line falls into the file out of the row above it: with the rule from its call as soon as the call returns,
    // as shipped from the whole second run at once when the run is done.
    way.between.forEach((entry, place) => tile(ctx, tileX(place), lerp(rows.first, rows.between, ease(entry.fall)), entry.label, entry.shown, null));
    if (way.empty !== undefined) say(way.empty, 'nothing: the labels were in memory', tileX(0) + 6, rows.between + 15, RED);
    if (way.cut !== undefined) outlined(ctx, tileX(scene.killedAt - 1), lerp(rows.first, rows.between, ease(way.cutFall)), 'cut off', way.cut);
    // Reading the file: what it has falls into the second run.
    if (way.found) way.found.forEach((entry, place) => { if (entry.has) say(entry.shown, 'has it', tileX(place) + TILE / 2, lerp(rows.between, rows.second, ease(entry.fall)) + 15, DIM, 10.5, 'center'); });
    way.second.forEach((entry, place) => { if (entry.what === 'asked') tile(ctx, tileX(place), dropped(entry, rows.second), 'asked', entry.shown, color); });
    way.after.forEach((entry, place) => tile(ctx, tileX(place), lerp(rows.second, rows.after, ease(entry.fall)), entry.label, entry.shown, null));
  };
  panel(scene.shipped, ROWS.shipped, AMBER, 'as shipped');
  panel(scene.rule, ROWS.rule, GREEN, 'with the rule');
  say(scene.rule.nothing, 'counts as nothing', tileX(scene.killedAt) + 6, ROWS.rule.between + 15, RED);

  const { shipped, rule } = scene.counts;
  say(scene.shippedLine, `as shipped: ${shipped.first.calls} and ${shipped.second.calls} calls, ${shipped.calls} for ${shipped.second.labels} labels; ${shipped.twice} labels were paid for twice`, LEFT, 378, RED);
  say(scene.ruleLine, `with the rule: ${rule.first.calls} and ${rule.second.calls} calls, ${rule.calls} for ${rule.second.labels} labels; ${rule.twice} were paid for twice`, LEFT, 396, GREEN);
  say(scene.totalsLine, 'either way one call is lost with the kill: the one it came in', LEFT, 414, INK);
  say(scene.practiceLine, practiceLineOf(scene.practice), LEFT, 432, AMBER);

  // The key.
  let x = LEFT;
  for (const [color, text, width] of [[AMBER, 'a call, as shipped', 168], [GREEN, 'a call, with the rule', 190]]) {
    ctx.fillStyle = color;
    ctx.fillRect(x, 452, 4, 14);
    label(ctx, text, x + 12, 463);
    x += width;
  }
  ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.strokeRect(x + 1, 453, 21, 13); ctx.lineWidth = 1;
  label(ctx, 'killed, or cut off by the kill', x + 32, 463);
  ctx.globalAlpha = 1;
}
