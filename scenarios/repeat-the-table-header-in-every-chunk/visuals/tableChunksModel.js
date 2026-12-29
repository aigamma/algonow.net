// The lesson's animation, without a DOM: the same by_lines, with_header,
// name_of, chunk_of, and readable as solution.py (and the with_caption of the
// practice answer and of the practice file as shipped), run on the same table
// (python/fixtures/table.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// by_lines: what shipped, chunks of `size` lines, whatever the lines are.
export function byLines(lines, size) {
  const chunks = [];
  for (let start = 0; start < lines.length; start += size) chunks.push(lines.slice(start, start + size));
  return chunks;
}

// with_header: chunks of a table that each begin with the header and have at most `size` lines in all.
export function withHeader(lines, size, head = 2) {
  const rows = size - head;
  if (rows < 1) throw new RangeError(`a chunk of ${size} lines has no room for a row under the header`);
  const header = lines.slice(0, head);
  const body = lines.slice(head);
  const chunks = [];
  for (let start = 0; start < body.length; start += rows) chunks.push([...header, ...body.slice(start, start + rows)]);
  return chunks;
}

// The cells of a row of a table, without the spaces around them; a line that is no row has none.
export const cellsOf = (row) => (row.split('|').length > 2 ? row.split('|').slice(1, -1).map((cell) => cell.trim()) : []);
// name_of: the first cell of a row, and an empty name for a line that is no row.
export const nameOf = (row) => (row.split('|').length > 2 ? row.split('|')[1].trim() : '');
// chunk_of: the chunk that holds the row with this name, or null.
export const chunkOf = (chunks, name) => chunks.find((chunk) => chunk.some((line) => nameOf(line) === name)) ?? null;
// readable: how many rows are in a chunk that begins with the header.
export const readable = (chunks, header) => chunks.reduce((count, chunk) => count + (header.every((line, place) => chunk[place] === line) ? chunk.length - header.length : 0), 0);

// with_caption, from the practice answer: every chunk begins with the caption and the header.
export const withCaption = (caption, lines, size, head = 2) => withHeader(lines, size - 1, head).map((chunk) => [caption, ...chunk]);
// with_caption as the practice file ships: the caption on top of the first chunk only.
export function withCaptionShipped(caption, lines, size, head = 2) {
  const chunks = withHeader(lines, size, head);
  if (chunks.length) chunks[0] = [caption, ...chunks[0]];
  return chunks;
}

const linesIn = (chunks) => chunks.reduce((sum, chunk) => sum + chunk.length, 0);

export function buildTrace(data) {
  const { table, size, head, caption, practiceSize } = data;
  const header = table.slice(0, head);
  const places = (chunks) => chunks.map((chunk) => chunk.map((line) => table.indexOf(line)));
  const side = (chunks) => ({ chunks: places(chunks), team: chunks.indexOf(chunkOf(chunks, 'Team')), readable: readable(chunks, header), lines: linesIn(chunks) });
  const answered = withCaption(caption, table, practiceSize, head);
  const asShipped = withCaptionShipped(caption, table, practiceSize, head);
  const report = (chunks) => ({ chunks: chunks.length, begin: chunks.filter((chunk) => chunk[0] === caption).length, longest: Math.max(...chunks.map((chunk) => chunk.length)) });
  return { size, head, rows: table.length - head, lines: table.length, shipped: side(byLines(table, size)), ruled: side(withHeader(table, size, head)),
    practice: { size: practiceSize, ...report(answered), shipped: report(asShipped) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The table, the cuts by lines,
// the question, the chunks with the header, the answer, the two results, and
// the practice variation.
const DURATION = { table: 4.4, lines: 4.4, question: 4.6, header: 4.8, answer: 4.2, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const names = cellsOf(data.table[0]);
  const team = cellsOf(data.table.find((line) => nameOf(line) === 'Team'));
  const { rows } = trace;
  push('table', `A table of ${rows} rows under a header of ${trace.head} lines: the names of the columns, and a rule.`);
  push('lines', `As shipped, the page is cut into chunks of ${trace.size} lines. Only the first chunk has the header: ${trace.shipped.readable} of ${rows} rows are in a chunk that says what the columns are.`);
  push('question', `A question about the ${team[0]} plan finds the chunk with that row: ${team.slice(1).join(', ')}, and nothing that says which of them is the ${names[1]}.`);
  push('header', `With the header in every chunk, a chunk is the header and up to ${trace.size - trace.head} rows: ${trace.ruled.chunks.length} chunks, and each one begins with the names of the columns.`);
  push('answer', `Now the chunk with the row of ${team[0]} says what its numbers are: ${names.slice(1).map((name, place) => `${name} ${team[place + 1]}`).join(', ')}.`);
  push('totals', `The same table, two ways to cut it: ${trace.shipped.readable} of ${rows} rows can be read as shipped, and ${trace.ruled.readable} of ${rows} with the header, for ${trace.ruled.lines} lines where there were ${trace.lines}.`);
  push('practice', `Practice variation: the table has a caption. With the caption on every chunk as well, ${trace.practice.begin} of ${trace.practice.chunks} chunks begin with it, and the longest has ${trace.practice.longest} lines.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
export const COME = 0.4;

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // Rings close on the header of the chunk as shipped that has it, once the strips have come; on the row of the question as
  // it turns violet, and then on its chunk if that has no header; on the header of each chunk with the header once the chunk
  // is whole; on the row of the question there as it turns violet, and then on the header above it; and with the results, on
  // the chunks as shipped without the header and around all the chunks with the header.
  const [rings, ring] = ringsFor(beat.kind, local), team = data.table.findIndex((line) => nameOf(line) === 'Team');
  const left = trace.shipped.chunks.map((chunk) => chunk.length), right = trace.ruled.chunks.map((chunk) => chunk.length);
  const begins = (chunk) => chunk.slice(0, trace.head).every((place, at) => place === at);
  const lines = (column, counts, index, from, to = from) => ({ box: [X_COL[column] + 7, lineY(counts, index, from) - 10, 240, (to - from) * LINE_H + 14] });
  const whole = (counts, index) => ({ box: [X_COL[0] - 3, cardTop(counts, index) - 3, CARD_W + 6, cardHeight(counts[index]) + 6] });
  trace.shipped.chunks.forEach((chunk, index) => (begins(chunk) ? ring(lines(0, left, index, 0, trace.head - 1), GREEN, 'lines', 2.7) : ring(whole(left, index), RED, 'totals', 0.5)));
  const asked = trace.shipped.chunks[trace.shipped.team];
  ring(lines(0, left, trace.shipped.team, asked.indexOf(team)), VIOLET, 'question', 0.5);
  if (!begins(asked)) ring(whole(left, trace.shipped.team), RED, 'question', 1.2);
  right.forEach((count, index) => ring(lines(1, right, index, 0, trace.head - 1), GREEN, 'header', 0.5 + 3.0 * (index + 1) / right.length));
  ring(lines(1, right, trace.ruled.team, trace.ruled.chunks[trace.ruled.team].indexOf(team)), VIOLET, 'answer', 0.5);
  ring(lines(1, right, trace.ruled.team, 0, trace.head - 1), GREEN, 'answer', 1.2);
  ring({ box: [X_COL[1] - 3, TOP - 3, CARD_W + 6, cardTop(right, right.length) - GAP - TOP + 6] }, GREEN, 'totals', 1.4);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data,
    // How many lines of the table are shown so far.
    table: state('table', 0.3, 1.8) * trace.lines,
    // How far the table has come apart into the chunks that shipped, and whether they are marked.
    cut: state('lines', 0.5, 1.4),
    marks: state('lines', 2.2, 0.5),
    asked: state('question', 0.5, 0.5),
    // How many chunks with the header are shown so far.
    cards: state('header', 0.5, 3.0) * trace.ruled.chunks.length,
    answer: state('answer', 0.5, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion: how far each line of the table has come, the k-th of n in COME seconds from 0.3 + 1.8 k / n seconds into the
    // first step, the very moment at which the picture at rest takes it in; and the rings.
    motion: { lines: Array.from({ length: trace.lines }, (_, k) => state('table', 0.3 + 1.8 * k / trace.lines, COME)), rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', VIOLET = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X_COL = [28, 480], X_NOTE = [322, 774], CARD_W = 284, LINE_H = 13, PAD = 5, GAP = 10, TOP = 86, STRIP = 3, DOT = 8;
export const cardHeight = (count) => count * LINE_H + 2 * PAD;
// The top of the card of a chunk, in a column whose chunks have `counts` lines.
export const cardTop = (counts, index) => TOP + counts.slice(0, index).reduce((sum, count) => sum + cardHeight(count) + GAP, 0);
// The baseline of a line of a chunk, and of a line of the table before it is cut.
export const lineY = (counts, index, place) => cardTop(counts, index) + PAD + 10 + place * LINE_H;
export const uncutY = (place) => TOP + PAD + 10 + place * LINE_H;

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
  // In motion a text rises into its place as it fades in.
  const m = scene.motion;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace, data } = scene;
  const { table } = data;
  const names = cellsOf(table[0]);
  const teamPlace = table.findIndex((line) => nameOf(line) === 'Team');
  const team = cellsOf(table[teamPlace]);
  label(ctx, 'a table of seven rows in chunks of four lines: which chunks say what the columns are', X_NAME, 30, INK, 13);
  label(ctx, 'a card is a chunk, with its lines as the retriever hands them to the model', X_NAME, 50, DIM);
  label(ctx, `as shipped: chunks of ${trace.size} lines`, X_COL[0], 76, RED);
  label(ctx, 'with the header in every chunk', X_COL[1], 76, GREEN);

  // A chunk: a card with its lines, a strip at its left that is green when it begins with the header and red when
  // it does not, and the row of the question in violet once the question is asked. In motion a card is as high as
  // `grown` of its height, from its top, and its strip grows down; on the left a line rises into its place as it comes,
  // and on the right a line shows as the card grows over it. `part` draws the card and its strip alone ('band'), or its
  // lines alone ('lines'), or both.
  const card = (column, top, chunk, alpha, marks, asked, yOf, grown = 1, part = 'both') => {
    if (alpha <= 0) return;
    const hasHeader = chunk.slice(0, trace.head).every((place, index) => place === index), high = cardHeight(chunk.length) * grown;
    if (part !== 'lines') {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = BAND;
      ctx.fillRect(X_COL[column], top, CARD_W, high);
      if (marks > 0) {
        ctx.globalAlpha = alpha * marks;
        ctx.fillStyle = hasHeader ? GREEN : RED;
        ctx.fillRect(X_COL[column], top, STRIP, high * (m ? ease(marks) : 1));
      }
    }
    if (part !== 'band') chunk.forEach((place, index) => {
      if (column === 0 && clamp01(scene.table - place) <= 0) return;
      const q = column ? (m ? clamp01((high - PAD - index * LINE_H) / LINE_H) : 1) : got(m?.lines, place);
      if (q <= 0) return;
      const color = place === teamPlace && asked > 0 ? VIOLET : (place < trace.head ? INK : DIM);
      ctx.globalAlpha = alpha * q;
      label(ctx, table[place], X_COL[column] + 10, yOf(index, place) + (m && !column ? away(q) : 0), color, 9.5);
    });
    ctx.globalAlpha = 1;
  };

  // The chunks that shipped: the table as one block at first, which comes apart at the cuts (eased, in motion). While the
  // table is one block a card reaches 2 px above the last line of the card over it, so every card is laid before any line
  // is written on one.
  const left = trace.shipped.chunks.map((chunk) => chunk.length);
  const leftTop = (chunk, index) => uncutY(chunk[0]) - PAD - 10 + (cardTop(left, index) - (uncutY(chunk[0]) - PAD - 10)) * (m ? ease(scene.cut) : scene.cut);
  trace.shipped.chunks.forEach((chunk, index) => card(0, leftTop(chunk, index), chunk, clamp01(scene.table - chunk[0]), scene.marks, scene.asked, null, 1, 'band'));
  trace.shipped.chunks.forEach((chunk, index) => {
    const top = leftTop(chunk, index);
    card(0, top, chunk, clamp01(scene.table - chunk[0]), scene.marks, scene.asked, (place) => top + PAD + 10 + place * LINE_H, 1, 'lines');
    const hasHeader = chunk.slice(0, trace.head).every((place, at) => place === at);
    if (!hasHeader) say(scene.marks, 'no header', X_NOTE[0], top + cardHeight(chunk.length) / 2 + 3, RED, 9.5);
    if (index === trace.shipped.team) say(scene.asked, `which is the ${names[1]}?`, X_NOTE[0], top + PAD + 10 + chunk.indexOf(teamPlace) * LINE_H, RED, 9.5);
  });

  // The chunks with the header, one after the other; in motion each grows down from its top as it fades in.
  const right = trace.ruled.chunks.map((chunk) => chunk.length);
  trace.ruled.chunks.forEach((chunk, index) => {
    const top = cardTop(right, index), shown = clamp01(scene.cards - index);
    card(1, top, chunk, shown, 1, scene.answer, (place) => lineY(right, index, place), m ? ease(shown) : 1);
    if (index === trace.ruled.team) say(scene.answer, `${names[1]}: ${team[1]}`, X_NOTE[1], lineY(right, index, chunk.indexOf(teamPlace)), GREEN, 9.5);
  });

  say(scene.shippedLine, `as shipped, by lines: ${trace.shipped.readable} of ${trace.rows} rows are in a chunk that says what the columns are`, X_NAME, 386, RED);
  say(scene.ruleLine, `with the header in every chunk: ${trace.ruled.readable} of ${trace.rows} rows, for ${trace.ruled.lines} lines where there were ${trace.lines}`, X_NAME, 404, GREEN);
  say(scene.practiceLine, `practice: a caption on every chunk as well: ${trace.practice.begin} of ${trace.practice.chunks} chunks begin with it, and the longest has ${trace.practice.longest} lines`, X_NAME, 422, AMBER);
  if (m) drawRings(ctx, m.rings, (one) => one.box);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 443, DOT, DOT);
  label(ctx, 'a chunk that begins with the header', x + 16, 451);
  x += 292;
  ctx.fillStyle = RED; ctx.fillRect(x, 443, DOT, DOT);
  label(ctx, 'a chunk without the header', x + 16, 451);
  x += 230;
  label(ctx, 'the row that the question is about', x, 451, VIOLET);
  ctx.globalAlpha = 1;
}
