// The lesson's animation, without a DOM: the same put, collect, flatten,
// columns, and to_csv as solution.py (and the practice answer's
// collect_counting), run on the same records (python/fixtures/records.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.
//
// One honest shortcut: what shipped wrote a nested value as the text Python
// gives a dictionary, which JavaScript does not produce. Those cells are
// carried in records.json, pinned by a Python test that writes them again.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// put from solution.py: store a value under a column name that is still free.
export function put(row, name, value) {
  if (row.has(name)) throw new RangeError(`two values want the column ${name}`);
  row.set(name, value);
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// collect from solution.py: the function calls itself for a value inside a value, with a path one name longer.
export function collect(value, path, row) {
  if (isRecord(value)) {
    for (const [key, inner] of Object.entries(value)) collect(inner, [...path, key], row);
  } else if (Array.isArray(value)) {
    value.forEach((inner, position) => collect(inner, [...path, String(position)], row));
  } else {
    put(row, path.join('.'), value);
  }
}

// flatten from solution.py: one flat row for one nested record. A Map keeps the columns in the order they were found.
export function flatten(record) {
  if (!isRecord(record)) throw new RangeError('a record has to be a dictionary');
  const row = new Map();
  collect(record, [], row);
  return row;
}

// collect_counting and flatten_counting from practice_answer.py: a list becomes one column with its length.
export function collectCounting(value, path, row) {
  if (isRecord(value)) {
    for (const [key, inner] of Object.entries(value)) collectCounting(inner, [...path, key], row);
  } else if (Array.isArray(value)) {
    put(row, [...path, 'count'].join('.'), value.length);
  } else {
    put(row, path.join('.'), value);
  }
}

export function flattenCounting(record) {
  const row = new Map();
  collectCounting(record, [], row);
  return row;
}

// columns from solution.py: every column that any row has, in the order they are first seen.
export function columns(rows) {
  const names = [];
  for (const row of rows) for (const name of row.keys()) if (!names.includes(name)) names.push(name);
  return names;
}

// to_csv from solution.py: a missing value is an empty cell, and a cell is quoted only when it has to be.
export function toCsv(rows, names) {
  const cell = (value) => {
    const text = value === undefined || value === null ? '' : String(value);
    if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
    return names.length === 1 && text === '' ? '""' : text;
  };
  return [names.join(','), ...rows.map((row) => names.map((name) => cell(row.get(name))).join(','))].map((line) => `${line}\n`).join('');
}

export function buildTrace(data) {
  const rows = data.records.map(flatten);
  const names = columns(rows);
  const counted = data.records.map(flattenCounting);
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  return {
    columns: names,
    rows: rows.map((row) => ({ id: row.get('id'), cells: names.map((name) => (row.has(name) ? String(row.get(name)) : '')) })),
    walk: [...rows[2]].map(([name, value]) => ({ path: name.split('.'), value: String(value) })),
    csv: toCsv(rows, names),
    shipped: { columns: [...data.shipped.columns], rows: data.shipped.rows.map((cells) => [...cells]) },
    totals: { input: sum(rows.map((row) => row.get('usage.input'))), cached: sum(rows.map((row) => row.get('usage.cache.read') ?? 0)),
      failed: rows.filter((row) => row.has('error.type')).map((row) => row.get('id')) },
    practice: { columns: columns(counted), counts: counted.map((row) => row.get('tools.count')), total: sum(counted.map((row) => row.get('tools.count'))) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. One record, what shipped made
// of it, three stretches of the walk into it (each ends at the value whose
// number is in WALK_ENDS), the other records, the totals, and the practice.
const DURATION = { intro: 4.0, shipped: 4.6, walk: [4.6, 4.2, 4.6], others: 4.4, totals: 4.2, practice: 4.0 };
const WALK_ENDS = [3, 5, 9];
const SHOWN = 2;                        // the record whose walk is shown: the third
// Motion, in seconds from the start of a beat. The lines of the record drop in. What shipped: everything under
// usage, then everything under tools, comes down into the one cell that holds it as text. The walk: the white
// bar goes to the value being read, the value travels to its cell in the table, and the column name comes up
// from the path joined by dots. The other records fill their cells from the top down. The totals: the values of
// usage.input, then of usage.cache.read, travel down into the line that adds them up.
const LINE_FOR = 0.35;
const HEAD_AT = 0.2, LIFT_AT = [0.5, 1.6], LIFT_STEP = 0.08, LIFT_FOR = 0.6, CELL_AT = [1.45, 2.65], CELL_FOR = 0.4;
const BAR_FOR = 0.25, FLY_FOR = 0.6;
const CELL_STEP = 0.05, OTHER_FOR = 0.4;
const ADD_AT = [0.3, 0.7], ADD_STEP = 0.12, ADD_FOR = 0.6, TOTAL_AT = 1.55;
export const DROP = 8;

// The record as lines of a tree: a name, and under it what is inside.
export function treeOf(record) {
  const lines = [];
  let leaf = 0;
  const walk = (value, path, depth) => {
    const entries = Array.isArray(value) ? value.map((inner, position) => [String(position), inner]) : Object.entries(value);
    for (const [key, inner] of entries) {
      const here = [...path, key];
      if (inner !== null && typeof inner === 'object') {
        lines.push({ depth, text: `${key}:`, name: here.join('.'), leaf: null });
        walk(inner, here, depth + 1);
      } else {
        lines.push({ depth, text: `${key}: ${JSON.stringify(inner)}`, name: here.join('.'), leaf });
        leaf += 1;
      }
    }
  };
  walk(record, [], 0);
  return lines;
}

const thousands = (count) => count.toLocaleString('en-US');
const list = (names) => (names.length > 2 ? `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}` : names.join(' and '));

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, duration, caption, extra = {}) => { beats.push({ kind, caption, start: t, duration, ...extra }); t += duration; };
  const { walk, totals, practice } = trace;
  const name = (step) => step.path.join('.');
  push('intro', DURATION.intro, 'One log record of a model call. The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list.');
  push('shipped', DURATION.shipped, `What shipped wrote the record with the ${trace.shipped.columns.length} columns of the first record. All of usage landed in one cell, as the text of a Python dictionary, and so did the list of tools. No spreadsheet can add that up.`);
  const readAt = [];
  let from = 0;
  WALK_ENDS.forEach((to, index) => {
    const caption = [
      `The function walks into the record with a list of the names on the way. At a plain value the names are joined by dots, and that is the column: ${list(walk.slice(from, to + 1).map(name))}.`,
      `Under usage there is another dictionary, so the function calls itself, with a path that is one name longer: ${walk[from].path.join(', ')}.`,
      `A list is entered item by item, and the position takes the place of a key: ${walk[from].path.join(', ')}, and later ${walk[to - 1].path.join(', ')}.`,
    ][index];
    const every = (DURATION.walk[index] - 1.2) / (to - from + 1);
    for (let leaf = from; leaf <= to; leaf += 1) readAt[leaf] = t + 0.5 + (leaf - from) * every;
    push('walk', DURATION.walk[index], caption, { from, to });
    from = to + 1;
  });
  const own = trace.columns.filter((column, position) => trace.rows.filter((row) => row.cells[position] !== '').length === 1 && trace.rows.at(-1).cells[position] !== '');
  push('others', DURATION.others, `The other ${trace.rows.length - 1} records fill the same table. A record without a value gets an empty cell, and the last one brings ${own.length} columns that only it has: ${list(own)}.`);
  push('totals', DURATION.totals, `Now a column can be added up: ${thousands(totals.input)} input tokens, and ${totals.cached} read from the cache. And the request with an error is in the table: ${totals.failed.join(', ')}.`);
  push('practice', DURATION.practice, `Practice variation: a list becomes one column with its length. Then the table has ${practice.columns.length} columns, and a record with fifty tool calls adds one column, where it would add a hundred.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start), readAt, tree: treeOf(data.records[SHOWN]) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how far the walk has come, which
// cells of the table are filled, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const read = trace.walk.map((step, leaf) => ramp(t, timeline.readAt[leaf], 0.3));
  const reading = read.findLastIndex((value) => value > 0);          // the value that was read last, or -1 before the walk
  const walking = reading >= 0 && beat.kind === 'walk';
  const path = reading >= 0 ? trace.walk[reading].path : [];
  const tree = timeline.tree.map((line, index) => ({ ...line, shown: state('intro', 0.3 + index * 0.14, LINE_FOR),
    read: line.leaf === null ? 0 : read[line.leaf], current: walking && line.leaf === reading,
    onPath: walking && line.leaf === null && path.join('.').startsWith(`${line.name}.`) }));
  const others = [0.5, 1.4, null, 2.3];                             // when each other record's column appears, in the beat for them
  // For the record that is walked, a cell appears when its value is read; the other records appear whole.
  const leafOf = trace.columns.map((column) => trace.walk.findIndex((step) => step.path.join('.') === column));
  // The other records fill their cells from the top down.
  const records = trace.rows.map((row, index) => ({ id: row.id, cells: row.cells,
    shown: index === SHOWN ? leafOf.map((leaf) => (leaf < 0 ? 0 : read[leaf]))
      : row.cells.map((cell, position) => state('others', others[index] + position * CELL_STEP, OTHER_FOR)) }));
  const names = trace.columns.map((name, position) => ({ name, shown: Math.max(...records.map((record) => (record.cells[position] === '' ? 0 : record.shown[position]))) }));
  // The walk: the bar goes from the value read before to the one being read; that value travels to its cell.
  const lineOf = (leaf) => timeline.tree.findIndex((line) => line.leaf === leaf);
  const bar = walking ? { from: reading > 0 ? lineOf(reading - 1) : -1, to: lineOf(reading), p: ramp(t, timeline.readAt[reading], BAR_FOR) } : null;
  const walkFly = walking ? { leaf: reading, column: trace.columns.indexOf(path.join('.')), p: ramp(t, timeline.readAt[reading], FLY_FOR) } : null;
  // What shipped: each line under usage, then each line under tools, comes down into the cell that holds it.
  let top = null;
  let order = 0;
  const lifts = timeline.tree.map((line) => {
    if (line.depth === 0) { top = line.name; order = 0; return null; }
    const group = trace.shipped.columns.indexOf(top) - 2;
    order += 1;
    return { group, p: state('shipped', LIFT_AT[group] + (order - 1) * LIFT_STEP, LIFT_FOR) };
  });
  // The totals: each value of usage.input, then of usage.cache.read, travels into the line that adds them up.
  const adds = [];
  ['usage.input', 'usage.cache.read'].forEach((column, which) => {
    const position = trace.columns.indexOf(column);
    trace.rows.filter((row) => row.cells[position] !== '').forEach((row, order) => {
      adds.push({ record: trace.rows.indexOf(row), position, which, p: state('totals', ADD_AT[which] + order * ADD_STEP, ADD_FOR) });
    });
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, tree, path, walking, names, records, bar, walkFly, lifts, adds,
    filled: state('others', 3.0, 0.4),
    shipped: { alpha: state('shipped', HEAD_AT, 0.4), columns: trace.shipped.columns, cells: trace.shipped.rows[SHOWN] },
    cellIn: [state('shipped', CELL_AT[0], CELL_FOR), state('shipped', CELL_AT[1], CELL_FOR)],
    totals: { alpha: state('totals', TOTAL_AT, 0.5), ...trace.totals },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, columnsInAll: trace.columns.length, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, TREE_Y = 78, STEP = 15, TABLE_X = 350, RECORD_X = [480, 580, 680, 780];
export const CHAR = 6.3;                // one character of the 10.5px text, near enough to aim at a place in a line
export const PATH_Y = 312, JOINED_Y = 328, SHIPPED_Y = 352, TOTALS_Y = 408, PRACTICE_Y = 430;
export const JOINED = 'joined by dots: ';
export const COLOR = { ink: INK, dim: DIM, cell: CELL, green: GREEN, amber: AMBER };
export const lineY = (index) => TREE_Y + index * STEP;
// Where a value starts in its line of the record: after the name, the colon and the space, and inside its quotes.
export function valueX(line) {
  const key = line.name.split('.').at(-1);
  const quoted = line.text.slice(key.length + 2).startsWith('"');
  return LEFT + line.depth * 14 + (key.length + 2 + (quoted ? 1 : 0)) * CHAR;
}
// Where the two sums start in the line of totals.
export function sumsAt(totals) {
  const first = 'a column can now be added up: usage.input = ';
  return [LEFT + first.length * CHAR, LEFT + `${first}${thousands(totals.input)} tokens, usage.cache.read = `.length * CHAR];
}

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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  label(ctx, 'every value inside a record gets a column that is named by the way to it', LEFT, 36, INK, 13);

  // The record, as it is logged: names, and under each name what is inside it.
  label(ctx, 'one record, as it is logged', LEFT, 58);
  // the white bar on the value being read: it goes there from the value read before, and onto the first it drops
  if (scene.bar) {
    const { from, to, p } = scene.bar;
    const e = ease(p);
    const y = (from >= 0 ? lerp(lineY(from), lineY(to), e) : lineY(to) - DROP * (1 - e)) - 11;
    ctx.fillStyle = CELL;
    ctx.fillRect(LEFT - 6, y, 296, STEP);
    ctx.fillStyle = INK;
    ctx.fillRect(LEFT - 6, y, 3, STEP);
  }
  scene.tree.forEach((line, index) => {
    if (line.shown <= 0) return;
    const color = line.onPath ? GREEN : (line.leaf === null || line.read > 0 ? INK : DIM);
    say(line.shown, line.text, LEFT + line.depth * 14, lineY(index) - DROP * (1 - ease(line.shown)), color);
  });
  if (scene.walking) {
    label(ctx, `path = [${scene.path.map((part) => `"${part}"`).join(', ')}]`, LEFT, PATH_Y, GREEN);
    label(ctx, `${JOINED}${scene.path.join('.')}`, LEFT, JOINED_Y, INK);
  }

  // The table, turned on its side: a line for each column, and the four records across.
  const started = scene.names.some((entry) => entry.shown > 0);
  const fall = (alpha) => DROP * (1 - ease(alpha));
  if (started) {
    label(ctx, 'column', TABLE_X, 58);
    scene.records.forEach((record, index) => {
      const alpha = Math.max(...record.shown);
      say(alpha, record.id, RECORD_X[index], 58 - fall(alpha), INK);
    });
  }
  const fly = scene.walkFly && scene.walkFly.p < 1 ? scene.walkFly : null;
  scene.names.forEach((entry, position) => {
    const y = TREE_Y + position * STEP;
    if (fly && fly.column === position) {
      // the column name comes up from the path joined by dots, and the value comes across from its line
      const e = ease(fly.p);
      const index = scene.tree.findIndex((line) => line.leaf === fly.leaf);
      say(entry.shown, entry.name, lerp(LEFT + JOINED.length * CHAR, TABLE_X, e), lerp(JOINED_Y, y, e), GREEN);
      say(scene.records[SHOWN].shown[position], scene.records[SHOWN].cells[position], lerp(valueX(scene.tree[index]), RECORD_X[SHOWN], e), lerp(lineY(index), y, e), INK);
    } else say(entry.shown, entry.name, TABLE_X, y - fall(entry.shown), GREEN);
    scene.records.forEach((record, index) => {
      const cell = record.cells[position];
      if (cell === '') say(Math.min(entry.shown, Math.max(...record.shown), scene.filled), '-', RECORD_X[index], y - fall(scene.filled), DIM);
      else if (!(fly && fly.column === position && index === SHOWN)) say(record.shown[position], cell, RECORD_X[index], y - fall(record.shown[position]), INK);
    });
  });
  say(scene.filled, '-  an empty cell: this record has no such value', TABLE_X, 276 - fall(scene.filled), DIM);

  // What shipped made of the same record.
  const { shipped, totals } = scene;
  say(shipped.alpha, `what shipped, for the same record: ${shipped.columns.length} columns, and two of them hold the text of a Python value`, LEFT, SHIPPED_Y - fall(shipped.alpha), AMBER);
  shipped.columns.forEach((name, position) => {
    if (position < 2) return;
    say(scene.cellIn[position - 2], `${name} = ${shipped.cells[position]}`, LEFT + 14, SHIPPED_Y + (position - 1) * 16 - fall(scene.cellIn[position - 2]), AMBER);
  });
  // everything under usage, then everything under tools, comes down into the one cell that holds it as text
  scene.lifts.forEach((lift, index) => {
    if (!lift || lift.p <= 0 || lift.p >= 1) return;
    const line = scene.tree[index];
    const e = ease(lift.p);
    const toX = LEFT + 14 + `${shipped.columns[lift.group + 2]} = `.length * CHAR;
    say(1 - 0.5 * lift.p, line.text, lerp(LEFT + line.depth * 14, toX, e), lerp(lineY(index), SHIPPED_Y + (lift.group + 1) * 16, e), AMBER);
  });
  // the values of a column travel down into the line that adds them up
  const sums = sumsAt(totals);
  for (const add of scene.adds) {
    if (add.p <= 0 || add.p >= 1) continue;
    const e = ease(add.p);
    say(1 - 0.5 * add.p, scene.records[add.record].cells[add.position], lerp(RECORD_X[add.record], sums[add.which], e), lerp(lineY(add.position), TOTALS_Y, e), GREEN);
  }
  say(totals.alpha, `a column can now be added up: usage.input = ${thousands(totals.input)} tokens, usage.cache.read = ${totals.cached}; with an error: ${totals.failed.join(', ')}`, LEFT, TOTALS_Y - fall(totals.alpha), GREEN);
  const { practiceTrace } = scene;
  say(scene.practice, `practice: a list becomes one column with its length: tools.count = ${practiceTrace.counts.join(', ')}; ${practiceTrace.columns.length} columns in place of ${scene.columnsInAll}`, LEFT, PRACTICE_Y - fall(scene.practice), AMBER);

  // The key.
  ctx.fillStyle = GREEN; ctx.fillRect(LEFT, 452, 21, 9);
  label(ctx, 'the names on the way to a value, and the column they make', LEFT + 30, 461);
  ctx.fillStyle = AMBER; ctx.fillRect(470, 452, 21, 9);
  label(ctx, 'what shipped', 500, 461);
  ctx.strokeStyle = LINE; ctx.strokeRect(610.5, 451.5, 20, 10);
  ctx.fillStyle = INK; ctx.fillRect(610, 451, 3, 11);
  label(ctx, 'the value that is being read', 640, 461);
  ctx.globalAlpha = 1;
}
