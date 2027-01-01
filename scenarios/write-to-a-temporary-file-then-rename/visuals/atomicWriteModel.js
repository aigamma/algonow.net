// The lesson's animation, without a DOM: the same export, write_shipped,
// write_then_rename, and read as solution.py (and the practice answer's
// write_then_rename), run on the same tickets (python/fixtures/tickets.json)
// against a small set of files held in memory, recorded as a trace, laid out
// on a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions on real files, so the picture
// cannot drift. After each rest the figure replays two further nights, and
// buildTrace refuses any nightly write it cannot draw truthfully.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// json.dumps of a record whose values are text: a colon and a comma are each followed by a space.
export const dumps = (record) => `{${Object.entries(record).map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(', ')}}`;

// export: hand out the tickets one at a time; the source goes away after `failsAfter` of them.
export function* exportTickets(tickets, failsAfter) {
  for (let place = 0; place < tickets.length; place += 1) {
    if (place === failsAfter) throw new Error('the source went away');
    yield tickets[place];
  }
}

// write_shipped: open the file itself, which empties it at once, and write the records into it.
export function writeShipped(files, path, records) {
  files.set(path, '');
  for (const record of records) files.set(path, `${files.get(path)}${dumps(record)}\n`);
}

// write_then_rename: write under a temporary name beside the file; when all is written, one rename.
export function writeThenRename(files, path, records) {
  const temporary = `${path}.tmp`;
  files.set(temporary, '');
  for (const record of records) files.set(temporary, `${files.get(temporary)}${dumps(record)}\n`);
  files.set(path, files.get(temporary));
  files.delete(temporary);
}

// write_then_rename from the practice answer: with no records at all, the file is left as it was.
export function writeThenRenameChecked(files, path, records) {
  const temporary = `${path}.tmp`;
  let written = 0;
  files.set(temporary, '');
  for (const record of records) {
    files.set(temporary, `${files.get(temporary)}${dumps(record)}\n`);
    written += 1;
  }
  if (written === 0) {
    files.delete(temporary);
    throw new RangeError('no records: the file is left as it was');
  }
  files.set(path, files.get(temporary));
  files.delete(temporary);
}

// read: the records of a file, one from each line.
export function read(files, path) {
  if (!files.has(path)) throw new Error(`no such file: ${path}`);
  return files.get(path).split('\n').filter((line) => line !== '').map((line) => JSON.parse(line));
}

const ids = (records) => records.map((record) => record.id);
// Run one write and let the failure of the source pass, as the demonstration does.
function attempt(write, files, path, records) {
  try { write(files, path, records); } catch (error) { if (error.message !== 'the source went away') throw error; }
}

// ------------------------------------------------------------------ limits

// The figure draws any nightly write whose steps it can tell truthfully and whose picture fits: the lesson's own and two
// further nights (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is refused here,
// with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'this nightly write cannot be drawn truthfully: ';
export const FIELDS = ['failsAfter', 'yesterday', 'today'];
// The captions count yesterday's records, the records written before the source goes away and those missing after it
// as several.
export const SEVERAL = 2;
// A box is as high as tonight's records, and the count of records stands under it: with 8 rows it reaches 300.3 px, and
// with 9 it would reach 322.3, into the first line under the boxes, which starts at 321.8.
export const ROWS = 8;
// A record's id and label, two spaces apart, are written in its bar from 14 px into the box: 25 characters of 6.3 px,
// 0.6 em, end at 171.5 px, 2.5 px short of the end of the bar at 174, and 26 would run past it.
export const LONGEST = 25;
export const CHAR = 6.3;

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const shown = (value) => (typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? String(value)));
const listed = (value) => (Array.isArray(value) ? `a list of ${value.length}` : shown(value));
// A text the figure can write and measure: one or more characters from the space to the tilde, each 0.6 em wide, which
// json.dumps writes as they are.
const isText = (value) => typeof value === 'string' && /^[\x20-\x7e]+$/.test(value);
export const rowOf = (ticket) => `${ticket.id}  ${ticket.label}`;
const isTicket = (ticket) => keyed(ticket, ['id', 'label']) && isText(ticket.id) && isText(ticket.label) && rowOf(ticket).length <= LONGEST;

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw('the input holds exactly failsAfter, yesterday and today');
  const { failsAfter, yesterday, today } = data;
  if (!(Array.isArray(yesterday) && yesterday.length >= SEVERAL && yesterday.length < ROWS)) {
    cannotDraw(`yesterday's records are ${listed(yesterday)}: a list of ${SEVERAL} to ${ROWS - 1}, as the captions count them as several, and tonight's export holds more, in at most ${ROWS} rows`);
  }
  if (!(Array.isArray(today) && today.length > yesterday.length && today.length <= ROWS)) {
    cannotDraw(`tonight's records are ${listed(today)}: a list of ${yesterday.length + 1} to ${ROWS}, more than yesterday's ${yesterday.length}, as the captions say that a reader finds ${yesterday.length} records before the rename and more after it, and at most ${ROWS}, as each box is as high as tonight's records, and with ${ROWS + 1} the count under a box would reach 322.3 px, into the first line under the boxes, which starts at 321.8`);
  }
  for (const [whose, tickets] of [["yesterday's", yesterday], ["tonight's", today]]) {
    const odd = tickets.findIndex((ticket) => !isTicket(ticket));
    if (odd >= 0) {
      cannotDraw(`record ${odd + 1} of ${whose} is ${shown(tickets[odd])}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most ${LONGEST} characters, as the bar of a record writes them in one line from 14 px into its box, and ${LONGEST} characters end at 171.5 px, 2.5 px short of the end of the bar`);
    }
  }
  if (!(Number.isInteger(failsAfter) && failsAfter >= SEVERAL && failsAfter <= today.length - SEVERAL)) {
    cannotDraw(`the source goes away after ${shown(failsAfter)}: a whole number from ${SEVERAL} to ${today.length - SEVERAL}, as the captions count the records written before it, and those missing after it, as several`);
  }
}

export function buildTrace(data) {
  refuseInput(data);
  return traceOf(data);
}

function traceOf(data) {
  const { failsAfter, yesterday, today } = data;
  const files = new Map();
  writeShipped(files, 'shipped.jsonl', yesterday);
  writeThenRename(files, 'tickets.jsonl', yesterday);
  attempt(writeShipped, files, 'shipped.jsonl', exportTickets(today, failsAfter));
  attempt(writeThenRename, files, 'tickets.jsonl', exportTickets(today, failsAfter));
  const shipped = { file: ids(read(files, 'shipped.jsonl')) };
  const rule = { file: ids(read(files, 'tickets.jsonl')), temporary: ids(read(files, 'tickets.jsonl.tmp')) };
  writeThenRename(files, 'tickets.jsonl', today);
  const again = { file: ids(read(files, 'tickets.jsonl')), temporary: files.has('tickets.jsonl.tmp') };
  const moments = [];
  for (let after = 0; after <= today.length; after += 1) {
    const each = new Map();
    writeShipped(each, 's.jsonl', yesterday);
    writeThenRename(each, 'r.jsonl', yesterday);
    attempt(writeShipped, each, 's.jsonl', exportTickets(today, after));
    attempt(writeThenRename, each, 'r.jsonl', exportTickets(today, after));
    moments.push({ written: after, shipped: read(each, 's.jsonl').length, rule: read(each, 'r.jsonl').length });
  }
  const practice = new Map();
  writeThenRenameChecked(practice, 'practice.jsonl', yesterday);
  let refused = null;
  try { writeThenRenameChecked(practice, 'practice.jsonl', [][Symbol.iterator]()); } catch (error) { if (!(error instanceof RangeError)) throw error; refused = error.message; }
  return {
    yesterday: ids(yesterday),
    today: ids(today),
    failsAfter,
    shipped,
    rule,
    again,
    moments,
    practice: { refused, file: read(practice, 'practice.jsonl').length, temporary: practice.has('practice.jsonl.tmp') },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. Yesterday's file, what opening
// it does, the run that fails as shipped, the same run with the rule, the
// run again, the rename, and the practice variation.
const DURATION = { intro: 4.2, opened: 4.2, failed: 4.6, temporary: 4.6, again: 4.2, rename: 4.6, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const old = trace.yesterday.length;
  const all = trace.today.length;
  const some = trace.shipped.file.length;
  push('intro', `Yesterday's file holds ${old} records. Tonight's run will write ${all}, and the trainer reads the file in the morning.`);
  push('opened', `As shipped, the job opens the file itself for writing. That empties it at once: yesterday's ${old} records are gone before one new record is written.`);
  push('failed', `The source goes away after ${some} records. The file holds ${some} records and reads cleanly, and nothing says that ${all - some} are missing.`);
  push('temporary', `With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's ${trace.rule.file.length} records.`);
  push('again', `The run again starts the temporary file from nothing, and this time it writes all ${trace.again.file.length} records.`);
  push('rename', `One rename puts the new file in place of the old one. A reader finds ${old} records before it and ${all} after it, and never anything between.`);
  push('practice', 'Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file.');
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
// Motion, in seconds: yesterday's records drop into both files, one row after another; a record that is written
// drops into its row; a file that is emptied loses its records at once, each shrinking to nothing; a red mark grows
// across the row where the source went away; the rename carries the eight records across; the lines drop in.
const ENTER_AT = 0.4, ENTER_STEP = 0.3, ENTER_FOR = 0.4;
export const DROP = 8;

// The drawable state at `elapsed` seconds: what each of the three files holds, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const some = trace.shipped.file.length;
  const all = trace.today.length;
  const renamed = state('rename', 0.8, 1.2);
  const emptied = state('again', 0.3, 0.4);
  // yesterday's records, row by row, as they drop into the files at the start
  const enter = data.yesterday.map((ticket, place) => state('intro', ENTER_AT + place * ENTER_STEP, ENTER_FOR));
  const firstRun = state('temporary', 0.6, 1.8) * some;
  const secondRun = state('again', 0.9, 2.4) * all;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, yesterday: data.yesterday, today: data.today, failsAfter: trace.failsAfter,
    moments: trace.moments, again: trace.again, ruleAfter: trace.rule,
    shipped: { old: 1 - state('opened', 0.6, 0.8), written: state('failed', 0.5, 1.8) * some, stopped: state('failed', 2.5, 0.5) },
    rule: { old: 1 - renamed, arrived: renamed },
    temporary: { exists: state('temporary', 0.3, 0.3) * (1 - state('rename', 1.9, 0.3)), written: emptied < 1 ? firstRun * (1 - emptied) : secondRun, firstRun: emptied < 1,
      stopped: state('temporary', 2.6, 0.5) * (1 - emptied), leaving: renamed },
    shippedLine: state('failed', 3.2, 0.5),
    ruleLine: state('temporary', 3.3, 0.5),
    againLine: state('rename', 2.4, 0.5),
    momentsLine: state('rename', 3.1, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    enter, emptied, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GRID = '#2a3550';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', OLD = '#38445f', NEW = '#1f5f5b';
export const COLOR = { ink: INK, red: RED, green: GREEN, amber: AMBER, old: OLD, new: NEW };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, BOX_TOP = 96, ROW = 22, BOX_WIDTH = 180;
export const BOX_X = { shipped: 60, file: 470, temporary: 690 };
export const rowTop = (place) => BOX_TOP + 4 + place * ROW;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const rows = scene.today.length;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  // A file: its name, an outline as high as eight records, and under it what a reader would count.
  const box = (alpha, x, name, count) => {
    ctx.globalAlpha = Math.max(alpha, 0.25);
    ctx.fillStyle = GRID;
    const height = rows * ROW + 8;
    ctx.fillRect(x, BOX_TOP, BOX_WIDTH, 1);
    ctx.fillRect(x, BOX_TOP + height, BOX_WIDTH, 1);
    ctx.fillRect(x, BOX_TOP, 1, height);
    ctx.fillRect(x + BOX_WIDTH - 1, BOX_TOP, 1, height + 1);
    label(ctx, name, x, BOX_TOP - 10, alpha > 0.5 ? INK : DIM);
    ctx.globalAlpha = 1;
    label(ctx, count, x, BOX_TOP + height + 18, DIM);
  };
  const fall = (alpha) => DROP * (1 - ease(alpha));
  // One record of a file: yesterday's run wrote it, or tonight's. `drop` is how far it has come down into its row,
  // and `share` how much of its width is left while a file is emptied.
  const record = (alpha, x, place, ticket, color, shift = 0, drop = 1, share = 1) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x + 6 + shift, rowTop(place) - fall(drop), (BOX_WIDTH - 12) * ease(share), ROW - 4);
    label(ctx, `${ticket.id}  ${ticket.label}`, x + 14 + shift, rowTop(place) + 13 - fall(drop), INK);
    ctx.globalAlpha = 1;
  };
  // The red mark grows across the row where the source went away, and its words drop in under it.
  const stop = (alpha, x, place) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = RED;
    ctx.fillRect(x + 6, rowTop(place), (BOX_WIDTH - 12) * ease(alpha), 2);
    ctx.globalAlpha = 1;
    say(alpha, 'the source went away', x + 14, rowTop(place) + 16 - fall(alpha), RED);
  };
  const records = (count) => `${count} record${count === 1 ? '' : 's'}`;
  label(ctx, 'one nightly write, and what a reader finds in the file', LEFT, 30, INK, 13);
  label(ctx, 'as shipped', BOX_X.shipped, 62, RED, 12);
  label(ctx, 'with the rule', BOX_X.file, 62, GREEN, 12);

  // As shipped: one file. Opening it empties it, and tonight's records then take the place of yesterday's.
  const shippedWhole = Math.floor(scene.shipped.written + 1e-9);
  box(1, BOX_X.shipped, 'tickets.jsonl', scene.shipped.old >= 1 ? records(scene.yesterday.length) : records(shippedWhole));
  // Opening the file empties it at once: every record of yesterday shrinks away together.
  scene.yesterday.forEach((ticket, place) => record(scene.shipped.old * ease(scene.enter[place]), BOX_X.shipped, place, ticket, OLD, 0, scene.enter[place], scene.shipped.old));
  scene.today.forEach((ticket, place) => {
    const written = clamp01(scene.shipped.written - place);
    record(written, BOX_X.shipped, place, ticket, NEW, 0, written);
  });
  stop(scene.shipped.stopped, BOX_X.shipped, scene.failsAfter);

  // With the rule: the file, and the temporary file beside it.
  const arrived = scene.rule.arrived >= 1;
  box(1, BOX_X.file, 'tickets.jsonl', records(arrived ? scene.today.length : scene.yesterday.length));
  scene.yesterday.forEach((ticket, place) => record(scene.rule.old * ease(scene.enter[place]), BOX_X.file, place, ticket, OLD, 0, scene.enter[place]));
  const temporaryWhole = Math.floor(scene.temporary.written + 1e-9);
  const there = scene.temporary.exists > 0;
  box(scene.temporary.exists, BOX_X.temporary, 'tickets.jsonl.tmp', there ? records(temporaryWhole) : 'no such file');
  // The rename carries all eight records across in one move.
  const shift = (BOX_X.file - BOX_X.temporary) * ease(scene.temporary.leaving);
  // The run again empties the temporary file: its records shrink away. Every record written drops into its row.
  const emptying = scene.temporary.firstRun && scene.emptied > 0;
  scene.today.forEach((ticket, place) => {
    const written = clamp01(scene.temporary.written - place);
    record(written, BOX_X.temporary, place, ticket, NEW, shift, emptying ? 1 : written, emptying ? written : 1);
  });
  stop(scene.temporary.stopped, BOX_X.temporary, scene.failsAfter);

  const some = scene.ruleAfter.temporary.length;
  const seen = scene.moments.map((moment) => moment.shipped);
  say(scene.shippedLine, `as shipped: the file holds ${some} records and reads cleanly; yesterday it held ${scene.yesterday.length}`, LEFT, 330 - fall(scene.shippedLine), RED);
  say(scene.ruleLine, `with the rule: the file still holds yesterday's ${scene.ruleAfter.file.length} records; the ${some} new ones are in the temporary file`, LEFT, 348 - fall(scene.ruleLine), GREEN);
  say(scene.againLine, `the run again, to its end: ${scene.again.file.length} records in the file, and no temporary file`, LEFT, 366 - fall(scene.againLine), INK);
  say(scene.momentsLine, `at any moment of the write a reader finds ${scene.yesterday.length} records or ${scene.today.length} with the rule; as shipped, any number from ${Math.min(...seen)} to ${Math.max(...seen)}`, LEFT, 384 - fall(scene.momentsLine), INK);
  say(scene.practiceLine, 'practice: an export with no records is refused, and the file is left as it was', LEFT, 402 - fall(scene.practiceLine), AMBER);

  // The key.
  let x = LEFT;
  ctx.fillStyle = OLD; ctx.fillRect(x, 453, 18, 12);
  label(ctx, "a record that yesterday's run wrote", x + 26, 464);
  x += 290;
  ctx.fillStyle = NEW; ctx.fillRect(x, 453, 18, 12);
  label(ctx, "a record that tonight's run wrote", x + 26, 464);
  ctx.globalAlpha = 1;
}
