// The lesson's animation, without a DOM: the same type_name, profile, and
// schema_drift as solution.py (and the practice answer's one kind for
// numbers), run on the same two batches (python/fixtures/batches.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// type_name from solution.py, for values that came through JSON: a number
// with no fractional part is an int, as it was in the Python file (the
// lesson's decimals all have one; a Python test checks that).
export function typeName(value) {
  if (value === null) return 'NoneType';
  if (typeof value === 'boolean') return 'bool';
  if (typeof value === 'number') return Number.isInteger(value) ? 'int' : 'float';
  if (typeof value === 'string') return 'str';
  return Array.isArray(value) ? 'list' : 'dict';
}
// The practice answer: whole and decimal numbers are one kind.
export const kindName = (value) => (typeof value === 'number' ? 'number' : typeName(value));

// profile from solution.py: per field, the type names seen and the records that carry it.
export function profile(records, name = typeName) {
  const types = {};
  const counts = {};
  for (const record of records) {
    for (const [field, value] of Object.entries(record)) {
      if (!types[field]) types[field] = new Set();
      types[field].add(name(value));
      counts[field] = (counts[field] || 0) + 1;
    }
  }
  return { types, counts };
}

const sameSet = (a, b) => a.size === b.size && [...a].every((item) => b.has(item));

// schema_drift from solution.py.
export function schemaDrift(oldRecords, newRecords, name = typeName) {
  if (!oldRecords.length || !newRecords.length) throw new Error('both batches need at least one record');
  const before = profile(oldRecords, name);
  const after = profile(newRecords, name);
  const report = { added: [], removed: [], retyped: [], partial: [] };
  for (const field of [...new Set([...Object.keys(before.types), ...Object.keys(after.types)])].sort()) {
    if (!(field in before.types)) report.added.push(field);
    else if (!(field in after.types)) report.removed.push(field);
    else if (!sameSet(before.types[field], after.types[field])) report.retyped.push(field);
    if (field in after.counts && after.counts[field] < newRecords.length) report.partial.push(field);
  }
  return report;
}

// What shipped: every record has an id and a text.
export const shippedCheck = (records) => records.every((record) => 'id' in record && 'text' in record);

function side(records, name) {
  const { types, counts } = profile(records, name);
  const sorted = {};
  for (const field of Object.keys(types).sort()) sorted[field] = [...types[field]].sort();
  return { records: records.length, types: sorted, counts };
}

// What Python says when the filter on score meets a value that is not a number.
function filterError(records, field) {
  const stuck = records.find((record) => typeof record[field] !== 'number');
  return stuck ? `'>=' not supported between instances of '${typeName(stuck[field])}' and 'float'` : '';
}

export function buildTrace(data) {
  const before = side(data.old, typeName);
  const after = side(data.new, typeName);
  return {
    old: before,
    new: after,
    fields: [...new Set([...Object.keys(before.types), ...Object.keys(after.types)])].sort(),
    report: schemaDrift(data.old, data.new),
    shipped: { old: shippedCheck(data.old), new: shippedCheck(data.new) },
    filterError: filterError(data.new, 'score'),
    practice: { old: side(data.old, kindName).types, new: side(data.new, kindName).types, report: schemaDrift(data.old, data.new, kindName) },
  };
}

// The verdicts of one field, in the order the report lists its kinds.
export function verdictsOf(trace, field) {
  const found = ['added', 'removed', 'retyped', 'partial'].filter((kind) => trace.report[kind].includes(field));
  return found.length ? found : ['same'];
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two batches are profiled
// record by record, then the two profiles are compared a finding at a time:
// the rename, each retyped field, the unchanged ones; then what happened to
// the job, and the practice variation.
const INTRO = 3.2;
const SCAN_AT = 0.4;            // inside a profile beat: the first record is read
const SCAN_STEP = 0.8;          // one record
const SCAN_TAIL = 0.8;
const COMPARE = { rename: 3.0, retyped: 2.8, same: 2.2 };
const VERDICT_AT = 0.9;         // inside a compare beat: the verdict is written
const FAILURE = 3.4;
const PRACTICE = 3.2;
// Motion, in seconds from the start of a beat. In the intro the records drop into the grids. While a batch is
// read, the amber frame moves to the record in hand, and each type name it adds to a field's set travels from its
// cell to that field's row in the table, where the entry changes as it arrives. A comparison reads its rows from left to
// right, up to the verdict, which drops in. The filter drops onto the first score of today's batch and goes down
// the column to the value it stops at; then the lines below drop in.
const ENTER_AT = 0.2, ENTER_STEP = 0.15, ENTER_FOR = 0.5;
const CURSOR_FOR = 0.3;
const SEND_AT = 0.1, SEND_STEP = 0.04, SEND_FOR = 0.45;
const FOCUS_AT = 0.1, FOCUS_FOR = 0.8;
const FILTER_AT = 0.1, FILTER_DROP = 0.3, FILTER_SLIDE_AT = 0.5, FILTER_SLIDE = 0.35, FAILURE_AT = 0.9;
export const DROP = 8;

const list = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const { report, fields } = trace;
  add({ kind: 'intro',
    caption: `Yesterday's batch has ${trace.old.records} records and today's has ${trace.new.records}. Each cell shows the type of one value. What shipped checks only that every record has an id and a text, and both batches pass.` }, INTRO);
  const single = Object.values(trace.old.types).every((names) => names.length === 1);
  add({ kind: 'profile', label: 'old',
    caption: `Profile the old batch: for each field, the set of type names seen, and the records that carry it. ${Object.keys(trace.old.types).length} fields, each in all ${trace.old.records} records${single ? ', one type each' : ''}.` },
  SCAN_AT + trace.old.records * SCAN_STEP + SCAN_TAIL);
  const mixed = Object.keys(trace.new.types).filter((field) => trace.new.types[field].length > 1);
  const partial = report.partial.map((field) => `${field} is in ${trace.new.counts[field]} of ${trace.new.records} records`);
  add({ kind: 'profile', label: 'new',
    caption: `Profile the new batch the same way. ${mixed.map((field) => `${field} collects ${list(trace.new.types[field])}`).join('; ')}.${partial.length ? ` And ${partial.join('; ')}.` : ''}` },
  SCAN_AT + trace.new.records * SCAN_STEP + SCAN_TAIL);

  if (report.added.length || report.removed.length) {
    add({ kind: 'compare', label: 'rename', fields: [...report.removed, ...report.added],
      caption: `${list(report.removed)} is in the old profile only, and ${list(report.added)} is in the new one only. A rename shows up as one field removed and one field added.` }, COMPARE.rename);
  }
  // The retyped fields, the one that broke the job first.
  const order = [...report.retyped].sort((a, b) => (a === 'score' ? -1 : b === 'score' ? 1 : 0));
  for (const field of order) {
    const from = list(trace.old.types[field]);
    const to = list(trace.new.types[field]);
    let note = '';
    if (trace.new.types[field].includes('str') && !trace.old.types[field].includes('str')) {
      const texts = data.new.filter((record) => typeof record[field] === 'string').map((record) => `"${record[field]}"`);
      note = ` ${texts.length} of today's values are text: ${list(texts)}.`;
    } else if (report.partial.includes(field)) {
      const missing = trace.new.records - trace.new.counts[field];
      note = ` One record holds None, and ${missing === 1 ? 'one has' : `${missing} have`} no ${field} at all: retyped and partial.`;
    } else if (trace.practice.report.retyped.includes(field) === false) {
      note = ' It is reported too, although both are numbers.';
    }
    add({ kind: 'compare', label: field, fields: [field], caption: `${field}: ${from} became ${to}.${note}` }, COMPARE.retyped);
  }
  const same = fields.filter((field) => verdictsOf(trace, field)[0] === 'same');
  if (same.length) add({ kind: 'compare', label: 'same', fields: same, caption: `${list(same)}: the same type in both batches, in every record.` }, COMPARE.same);

  const stuck = data.new.find((record) => typeof record.score !== 'number');
  add({ kind: 'failure',
    caption: `The filter on score, run on today's batch, stops at record ${stuck ? stuck.id : '?'}: ${trace.filterError}. The report shows it before the job starts.` }, FAILURE);
  const dropped = report.retyped.filter((field) => !trace.practice.report.retyped.includes(field));
  add({ kind: 'practice',
    caption: `Practice variation: int and float count as one kind, number. ${list(dropped)} drops out of the report; ${list(trace.practice.report.retyped)} remain.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how many records of each batch
// have been read, the profile as it stands (the type names collected so far),
// the verdicts written so far, the fields in hand, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind, label) => timeline.beats.findIndex((b) => b.kind === kind && (label === undefined || b.label === label));
  const state = (index, from, duration) => (beatIndex > index ? 1 : (beatIndex === index ? ramp(local, from, duration) : 0));

  const scanned = (label, records) => {
    const index = indexOf('profile', label);
    if (beatIndex > index) return { done: records.length, current: -1 };
    if (beatIndex < index || local < SCAN_AT) return { done: 0, current: -1 };
    const reading = Math.min(records.length - 1, Math.floor((local - SCAN_AT) / SCAN_STEP));
    const all = local >= SCAN_AT + records.length * SCAN_STEP;
    return { done: all ? records.length : reading + 1, current: all ? -1 : reading };
  };
  const oldScan = scanned('old', data.old);
  const newScan = scanned('new', data.new);
  // In the intro the records drop into the grids, the old ones first.
  const grid = (records, scan, first) => records.map((record, index) => ({
    id: String(record.id), read: index < scan.done, current: index === scan.current,
    cells: Object.entries(record).map(([field, value]) => ({ field, type: typeName(value) })),
    enter: beat.kind === 'intro' ? ramp(local, ENTER_AT + (first + index) * ENTER_STEP, ENTER_FOR) : 1,
  }));
  const collected = (records, done) => profile(records.slice(0, done));
  const before = collected(data.old, oldScan.done);
  const after = collected(data.new, newScan.done);
  const oldFields = Object.keys(data.old[0]);
  const newFields = Object.keys(data.new[0]);
  // The record in hand: the amber frame moves to it from the record before (onto the first it drops), and each type
  // name that it adds to a field's set travels from its cell to the table, left to right. A type name the set
  // already holds changes nothing, and stays in its cell.
  const reading = beat.kind === 'profile' ? (beat.label === 'old' ? oldScan : newScan).current : -1;
  const since = reading >= 0 ? local - (SCAN_AT + reading * SCAN_STEP) : 0;
  const cursor = reading >= 0 ? { grid: beat.label, from: reading - 1, to: reading, p: ramp(since, 0, CURSOR_FOR) } : null;
  const columns = beat.label === 'old' ? oldFields : newFields;
  const batch = beat.label === 'old' ? data.old : data.new;
  const prior = reading >= 0 ? collected(batch, reading) : null;
  const send = reading >= 0 ? { grid: beat.label, record: reading,
    cells: Object.entries(batch[reading]).filter(([field, value]) => !(prior.types[field] && prior.types[field].has(typeName(value)))).map(([field, value]) => {
      const column = columns.indexOf(field);
      return { field, type: typeName(value), column, p: ramp(since, SEND_AT + column * SEND_STEP, SEND_FOR) };
    }) } : null;
  // What the table shows: a field's list changes once the type name it gains has reached it.
  const waiting = (field, side) => Boolean(send) && send.grid === side && send.cells.some((cell) => cell.field === field && cell.p < 1);
  const names = (types, field) => (types[field] ? [...types[field]].sort() : []);

  const compares = timeline.beats.map((b, at) => ({ ...b, at })).filter((b) => b.kind === 'compare');
  const rows = trace.fields.map((field) => {
    const own = compares.find((b) => b.fields.includes(field));
    const verdict = own ? (beatIndex > own.at ? 1 : (beatIndex === own.at ? ramp(local, VERDICT_AT, 0.4) : 0)) : 0;
    return { field, oldTypes: before.types[field] ? [...before.types[field]].sort() : [], newTypes: after.types[field] ? [...after.types[field]].sort() : [],
      newCount: after.counts[field] || 0, newRead: newScan.done, verdicts: verdictsOf(trace, field), verdict,
      focus: beat.kind === 'compare' && beat.fields.includes(field),
      shownOld: waiting(field, 'old') ? names(prior.types, field) : names(before.types, field),
      shownNew: waiting(field, 'new') ? names(prior.types, field) : names(after.types, field) };
  });
  // The filter on score goes down today's score column and stops at the first value that is not a number.
  const stuck = data.new.findIndex((record) => typeof record.score !== 'number');
  const filter = beat.kind === 'failure' || (beat.kind === 'practice' && !finished)
    ? { column: newFields.indexOf('score'), stuck, drop: beat.kind === 'failure' ? ramp(local, FILTER_AT, FILTER_DROP) : 1,
      slide: beat.kind === 'failure' ? ramp(local, FILTER_SLIDE_AT, FILTER_SLIDE) : 1, alpha: beat.kind === 'failure' ? 1 : 1 - ramp(local, 0, 0.5) } : null;

  const failureIndex = indexOf('failure');
  const practiceIndex = indexOf('practice');
  return { t, beatIndex, beat: beat.kind, caption: beat.caption,
    oldGrid: grid(data.old, oldScan, 0), newGrid: grid(data.new, newScan, data.old.length), fade: beat.kind === 'intro' ? ramp(local, 0.2, 0.8) : 1,
    oldFields, newFields, rows, total: data.new.length, cursor, send, filter,
    focusIn: beat.kind === 'compare' ? ramp(local, FOCUS_AT, FOCUS_FOR) : 0,
    shipped: trace.shipped, shippedAlpha: beat.kind === 'intro' ? ramp(local, 1.6, 0.5) : 1,
    failure: state(failureIndex, FAILURE_AT, 0.5), filterError: trace.filterError,
    practice: finished ? 1 : state(practiceIndex, 0.6, 0.5), practiceReport: trace.practice.report, report: trace.report, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const TYPE_COLORS = { str: '#8696b8', float: '#5fd4d0', int: '#c9c26a', NoneType: '#d98ec2', bool: '#b78cff', list: '#b78cff', dict: '#b78cff' };   // which type a value is, not a judgement
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const GRID_X = 64, CELL_W = 54, CELL_H = 21, CELL_GAP = 3;
export const OLD_Y = 84, NEW_Y = 208;
export const TABLE_X = 452, TABLE_Y = 84, TABLE_PITCH = 29;
export const COLUMNS = [0, 70, 160, 272, 330];        // field, old types, new types, in new, verdict
export const CHAR = 6.3;                       // one character of the 10.5px text, near enough to aim at a name
export const COLOR = { ink: INK, dim: DIM, line: LINE, green: GREEN, amber: AMBER, red: RED, types: TYPE_COLORS };
export const cellX = (column) => GRID_X + column * (CELL_W + CELL_GAP);
export const rowTop = (grid, index) => (grid === 'old' ? OLD_Y : NEW_Y) + index * (CELL_H + CELL_GAP);
export const tableY = (index) => TABLE_Y + 15 + index * TABLE_PITCH;
// Where a type name that joins a field's list in the table is aimed: the middle of that name in the list.
export function nameAt(types, type, side) {
  const prefix = types.slice(0, types.indexOf(type)).map((name) => `${name}, `).join('');
  return TABLE_X + COLUMNS[side === 'old' ? 1 : 2] + (prefix.length + type.length / 2) * CHAR;
}

function drawGrid(ctx, scene, title, fields, records, top) {
  ctx.textAlign = 'left';
  ctx.font = `12px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.globalAlpha = scene.fade;
  ctx.fillText(title, LEFT, top - 26);
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  fields.forEach((field, column) => {
    ctx.textAlign = 'center';
    ctx.fillText(field, GRID_X + column * (CELL_W + CELL_GAP) + CELL_W / 2, top - 8);
  });
  records.forEach((record, row) => {
    // a record drops into its row as the grid appears
    const y = top + row * (CELL_H + CELL_GAP) - DROP * (1 - ease(record.enter));
    const alpha = scene.fade * Math.min(1, 2 * record.enter);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'left';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = record.current ? AMBER : DIM;
    ctx.fillText(record.id, LEFT, y + 15);
    fields.forEach((field, column) => {
      const x = GRID_X + column * (CELL_W + CELL_GAP);
      const cell = record.cells.find((candidate) => candidate.field === field);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = LINE;
      ctx.strokeRect(x, y, CELL_W, CELL_H);
      if (!cell) return;                                     // the record has no such field: the cell stays empty
      ctx.globalAlpha = alpha * 0.22;
      ctx.fillStyle = TYPE_COLORS[cell.type] || DIM;
      ctx.fillRect(x + 1, y + 1, CELL_W - 2, CELL_H - 2);
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.font = `10.5px ${MONO}`;
      ctx.fillStyle = TYPE_COLORS[cell.type] || DIM;
      ctx.fillText(cell.type === 'NoneType' ? 'None' : cell.type, x + CELL_W / 2, y + 15);
    });
  });
  ctx.globalAlpha = 1;
}

const VERDICT_COLORS = { same: GREEN, added: RED, removed: RED, retyped: RED, partial: RED };

function drawProfile(ctx, scene) {
  ctx.textAlign = 'left';
  ctx.font = `12px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('the two profiles, field by field', TABLE_X, TABLE_Y - 26);
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ['field', 'old types', 'new types', 'in new', 'verdict'].forEach((name, index) => ctx.fillText(name, TABLE_X + COLUMNS[index], TABLE_Y - 8));
  scene.rows.forEach((row, index) => {
    const y = TABLE_Y + 15 + index * TABLE_PITCH;
    if (row.focus) {
      // the comparison reads the row from left to right, up to the verdict
      const width = (W - LEFT - TABLE_X + 8) * ease(scene.focusIn);
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = INK;
      ctx.fillRect(TABLE_X - 8, y - 17, width, TABLE_PITCH - 3);
      ctx.globalAlpha = 1;
      if (scene.focusIn > 0 && scene.focusIn < 1) {
        ctx.globalAlpha = 0.45;
        ctx.fillRect(TABLE_X - 8 + width - 2, y - 17, 2, TABLE_PITCH - 3);
        ctx.globalAlpha = 1;
      }
    }
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.fillText(row.field, TABLE_X + COLUMNS[0], y);
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = row.shownOld.length ? INK : DIM;
    ctx.fillText(row.shownOld.length ? row.shownOld.join(', ') : '-', TABLE_X + COLUMNS[1], y);
    ctx.fillStyle = row.shownNew.length ? INK : DIM;
    ctx.fillText(row.shownNew.length ? row.shownNew.join(', ') : '-', TABLE_X + COLUMNS[2], y);
    ctx.fillStyle = DIM;
    if (row.newRead > 0) ctx.fillText(`${row.newCount} of ${row.newRead}`, TABLE_X + COLUMNS[3], y);
    if (row.verdict > 0) {
      ctx.globalAlpha = row.verdict;
      ctx.fillStyle = VERDICT_COLORS[row.verdicts[0]];
      ctx.fillText(row.verdicts.join(', '), TABLE_X + COLUMNS[4], y - DROP * (1 - ease(row.verdict)));
      ctx.globalAlpha = 1;
    }
  });
}

// The record in hand, outlined in amber, and the type names of its cells on their way to the table.
function drawReading(ctx, scene) {
  if (scene.cursor) {
    const { grid, from, to, p } = scene.cursor;
    const fields = grid === 'old' ? scene.oldFields : scene.newFields;
    const e = ease(p);
    const y = from >= 0 ? lerp(rowTop(grid, from), rowTop(grid, to), e) : rowTop(grid, to) - DROP * (1 - e);
    ctx.strokeStyle = AMBER;
    ctx.strokeRect(LEFT - 4, y - 2, cellX(fields.length) - CELL_GAP + 3 - (LEFT - 4), CELL_H + 4);
  }
  if (scene.send) {
    const { grid, record, cells } = scene.send;
    ctx.font = `10.5px ${MONO}`;
    ctx.textAlign = 'center';
    for (const cell of cells) {
      if (cell.p <= 0 || cell.p >= 1) continue;
      const e = ease(cell.p);
      const index = scene.rows.findIndex((row) => row.field === cell.field);
      const row = scene.rows[index];
      const x = lerp(cellX(cell.column) + CELL_W / 2, nameAt(grid === 'old' ? row.oldTypes : row.newTypes, cell.type, grid), e);
      ctx.fillStyle = TYPE_COLORS[cell.type] || DIM;
      ctx.fillText(cell.type, x, lerp(rowTop(grid, record) + 15, tableY(index), e));
    }
    ctx.textAlign = 'left';
  }
}

// The filter on score, going down today's score column to the value it stops at.
function drawFilter(ctx, scene) {
  const { filter } = scene;
  if (!filter || filter.alpha <= 0 || filter.drop <= 0) return;
  const y = lerp(rowTop('new', 0), rowTop('new', filter.stuck), ease(filter.slide)) - DROP * (1 - ease(filter.drop));
  ctx.globalAlpha = filter.alpha * Math.min(1, 0.25 + filter.drop);
  ctx.strokeStyle = filter.slide >= 1 ? RED : INK;
  ctx.strokeRect(cellX(filter.column) - 2, y - 2, CELL_W + 4, CELL_H + 4);
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineWidth = 1;
  ctx.font = `13px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('schema drift: profile each batch field by field, then compare the two profiles', LEFT, 36);
  drawGrid(ctx, scene, 'yesterday (old)', scene.oldFields, scene.oldGrid, OLD_Y);
  drawGrid(ctx, scene, 'today (new)', scene.newFields, scene.newGrid, NEW_Y);
  drawProfile(ctx, scene);
  drawReading(ctx, scene);
  drawFilter(ctx, scene);

  // the lines below the grids drop into place
  const line = (alpha, y, color, text) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'left';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(text, LEFT, y - DROP * (1 - ease(alpha)));
    ctx.globalAlpha = 1;
  };
  line(scene.shippedAlpha, 340, DIM, `what shipped, every record has an id and a text: old ${scene.shipped.old ? 'passes' : 'fails'}, new ${scene.shipped.new ? 'passes' : 'fails'}`);
  line(scene.failure, 362, RED, `the filter on score, on today's batch: ${scene.filterError}`);
  const found = ['added', 'removed', 'retyped', 'partial'].map((kind) => `${kind} ${scene.report[kind].join(', ') || '-'}`).join('; ');
  line(scene.failure, 384, INK, `the report, before the job: ${found}`);
  line(scene.practice, 410, AMBER, `practice, int and float as one kind: retyped ${scene.practiceReport.retyped.join(', ')}`);
  // The key.
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  let x = LEFT;
  for (const [name, label] of [['str', 'str'], ['float', 'float'], ['int', 'int'], ['NoneType', 'None']]) {
    ctx.fillStyle = TYPE_COLORS[name]; ctx.fillRect(x, 458, 10, 10);
    ctx.fillStyle = DIM; ctx.fillText(label, x + 16, 467);
    x += 74;
  }
  ctx.fillStyle = DIM; ctx.fillText('an empty cell: the record has no such field', x + 6, 467);
  ctx.fillStyle = RED; ctx.fillRect(x + 300, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('drift', x + 316, 467);
  ctx.fillStyle = GREEN; ctx.fillRect(x + 366, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('same', x + 382, 467);
  ctx.globalAlpha = 1;
}
