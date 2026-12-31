// The lesson's animation, without a DOM: the same chunks_with_paths,
// with_heading, words, and best as solution.py (and the practice answer's
// paragraph_chunks), run on the same page (python/fixtures/page.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.
//
// After each rest the figure replays the next of two further pages
// (python/fixtures/alternate-inputs.json), whose traces the Python suite derives
// from the same functions. buildTrace refuses a page that the captions cannot
// state truthfully or the canvas has no room for (see the limits at the end),
// and the lesson's own page passes every limit and draws exactly as before.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// str.splitlines() for a text whose lines end with a line feed.
export function splitLines(text) {
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

const levelOf = (line) => line.length - line.replace(/^#+/, '').length;
const titleOf = (line) => line.replace(/^#+/, '').trim();

// chunks_with_paths from solution.py: one chunk for each paragraph, with the headings that are open above it.
// `seen`, when given, receives the path that is open after every line.
export function chunksWithPaths(text, seen) {
  const path = [];
  const chunks = [];
  for (const line of splitLines(text)) {
    if (line.startsWith('#')) {
      path.splice(levelOf(line) - 1);           // del path[level - 1:]
      path.push(titleOf(line));
    } else if (line.trim()) {
      chunks.push([[...path], line.trim()]);    // a copy: the path goes on changing
    }
    seen?.push([...path]);
  }
  return chunks;
}

// with_heading from solution.py: the text of a chunk with its path in front of it.
export function withHeading([path, text]) {
  return path.length ? `${path.join(' > ')}: ${text}` : text;
}

// words from solution.py: the words of a text, in lowercase and without punctuation at their ends.
export function words(text) {
  const found = new Set();
  for (const raw of text.toLowerCase().split(/\s+/)) {
    const word = raw.replace(/^[.,:?>]+|[.,:?>]+$/g, '');
    if (word) found.add(word);
  }
  return found;
}

const sharedWords = (asked, text) => [...words(text)].filter((word) => asked.has(word)).length;

// best from solution.py: the number of the text that shares the most words with the question; the first of equals.
export function best(question, texts) {
  if (!texts.length) throw new RangeError('there are no chunks to search');
  const asked = words(question);
  let winner = 0;
  texts.forEach((text, number) => { if (sharedWords(asked, text) > sharedWords(asked, texts[winner])) winner = number; });
  return winner;
}

// paragraph_chunks from practice_answer.py: the lines of one paragraph joined into one chunk.
export function paragraphChunks(text) {
  const path = [];
  const chunks = [];
  let open = [];
  for (const line of [...splitLines(text), '']) {
    if (line.trim() && !line.startsWith('#')) { open.push(line.trim()); continue; }
    if (open.length) { chunks.push([[...path], open.join(' ')]); open = []; }
    if (line.startsWith('#')) { path.splice(levelOf(line) - 1); path.push(titleOf(line)); }
  }
  return chunks;
}

const count = (text) => text.split(/\s+/).filter(Boolean).length;

export function buildTrace(data) {
  refuseInput(data);
  const seen = [];
  const chunks = chunksWithPaths(data.page, seen);
  const plain = chunks.map(([, text]) => text);
  const headed = chunks.map(withHeading);
  let number = 0;
  const lines = splitLines(data.page).map((text, index) => {
    const entry = { text, path: seen[index] };
    if (text.startsWith('#')) entry.level = levelOf(text);
    else if (text.trim()) { entry.chunk = number; number += 1; }
    return entry;
  });
  const scored = (question, texts) => ({ scores: texts.map((text) => sharedWords(words(question), text)), pick: best(question, texts) });
  const questions = data.questions.map(([text, wanted]) => ({ text, wanted, plain: scored(text, plain), headed: scored(text, headed) }));
  const trace = {
    lines,
    chunks: chunks.map(([path, text]) => ({ path, text, headed: withHeading([path, text]) })),
    questions,
    right: { plain: questions.filter((entry) => entry.plain.pick === entry.wanted).length, headed: questions.filter((entry) => entry.headed.pick === entry.wanted).length },
    words: { text: plain.reduce((sum, text) => sum + count(text), 0), path: chunks.reduce((sum, [path]) => sum + count(path.join(' ')), 0) },
    practice: { lines: splitLines(data.longPage).length, perLine: chunksWithPaths(data.longPage).length,
      chunks: paragraphChunks(data.longPage).map(([path, text]) => ({ path, text })) },
  };
  refuseRun(trace);
  refusePace(trace);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The page, what shipped, four
// stretches of reading (each ends at the chunk named in WALK_ENDS), one
// question asked both ways, all the questions, and the practice variation.
const DURATION = { intro: 4.0, shipped: 4.4, walk: [4.6, 4.2, 4.8, 3.6], question: 5.0, tally: 4.2, practice: 4.0 };
const WALK_ENDS = [0, 1, 3, 4];
// The heading the two near twins share, as the captions name it: the chunks about refunds, both refund chunks.
const TOPICS = new Map([['Refunds', ['refunds', 'refund']], ['Returns', ['returns', 'return']], ['Invoices', ['invoices', 'invoice']],
  ['Payments', ['payments', 'payment']], ['Fees', ['fees', 'fee']], ['Trials', ['trials', 'trial']], ['Repairs', ['repairs', 'repair']],
  ['Delivery', ['delivery', 'delivery']], ['Pickup', ['pickup', 'pickup']], ['Shipping', ['shipping', 'shipping']]]);
// Names in a sentence: A, B and C. buildTimeline writes all four captions of a stretch and keeps one, so an empty
// list is written too.
const listed = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items.join(''));
// A count with its noun: 1 chunk, 3 chunks.
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
// What every heading does to the list: the titles it takes out, and the one it appends.
const opsOf = (lines) => lines.map((line, index) => (line.level
  ? { level: line.level, closed: (index ? lines[index - 1].path : []).slice(line.level - 1), opened: line.path.at(-1) }
  : null));

export function buildTimeline(trace) {
  const { lines, chunks, questions, right, practice } = trace;
  const beats = [];
  let t = 0;
  const push = (kind, duration, caption, extra = {}) => { beats.push({ kind, caption, start: t, duration, ...extra }); t += duration; };
  const ops = opsOf(lines);
  const asked = questions[0];
  const wrong = chunks[asked.plain.pick];
  const wanted = chunks[asked.wanted];
  const only = (a, b) => [...words(a.text)].filter((word) => !words(b.text).has(word));
  const topic = TOPICS.get(wanted.path.at(-1));
  const headings = lines.filter((line) => line.level).length;
  push('intro', DURATION.intro, `A help page of ${lines.length} lines: ${headings} headings and ${chunks.length} paragraphs. A heading starts with one # for each level.`);
  push('shipped', DURATION.shipped, `What shipped made one chunk of each paragraph and threw the headings away. Now the two chunks about ${topic[0]} differ in one word: ${only(wrong, wanted)[0]} or ${only(wanted, wrong)[0]}.`);

  const readAt = [];
  let from = 0;
  WALK_ENDS.forEach((last, index) => {
    const to = lines.findIndex((line) => line.chunk === last);
    const first = ops[from];
    const name = `The heading ${first.opened}`;
    const caption = [
      `Read the page from the top and keep the open headings in a list. Each heading is appended, and the first paragraph gets a copy of the list: ${lines[to].path.join(', ')}.`,
      `${name} has level ${first.level}, so it first deletes what is open at level ${first.level} or deeper: ${listed(first.closed)}. Then it is appended, and the next paragraph gets its copy.`,
      `${name} has level ${first.level}, and it closes ${first.closed.length} headings at once: ${listed(first.closed)}. The paragraphs under it get paths that start ${lines[from].path.join(', ')}.`,
      `${name} has level ${first.level} and closes everything that was open. The last paragraph gets ${lines[to].path.join(', ')}.`,
    ][index];
    const every = (DURATION.walk[index] - 1.0) / (to - from + 1);
    for (let line = from; line <= to; line += 1) readAt[line] = t + 0.5 + (line - from) * every;
    push('walk', DURATION.walk[index], caption, { from, to });
    from = to + 1;
  });

  const lucky = questions.filter((entry) => entry.plain.pick === entry.wanted
    && entry.plain.scores.filter((score) => score === Math.max(...entry.plain.scores)).length > 1).length;
  push('question', DURATION.question, `Ask: ${asked.text} The text alone shares ${asked.plain.scores[asked.wanted]} word with both ${topic[1]} chunks, and the first wins: the wrong one, under the heading ${wrong.path[1]}. With its path, the chunk under ${wanted.path[1]} shares ${asked.headed.scores[asked.wanted]}.`);
  push('tally', DURATION.tally, `Over all ${questions.length} questions the text alone finds ${right.plain}, and ${lucky} of those only by a tie that the order of the page decided. With the path in front, all ${right.headed} are right.`);
  push('practice', DURATION.practice, `Practice variation: join the lines of one paragraph into one chunk. A page of ${practice.lines} lines then gives ${plural(practice.chunks.length, 'chunk')}, where one chunk for each line makes ${practice.perLine}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start), readAt, ops };
}

// ----------------------------------------------------------------- scene

// Motion, in seconds: a paragraph's text travels from the page to its chunk; a heading's title travels into the
// list once it is read, while what it closes falls out; a chunk's copy of the list travels down to it; the question
// is scored down each column, and the box of best moves only to a score that is higher.
const FLY_FOR = 0.6, LIST_FOR = 0.4, COPY_FOR = 0.5, SCAN_STEP = 0.28, SLIDE_FOR = 0.25;
export const DROP = 8;

// The drawable state at `elapsed` seconds: how far the page has been read,
// the list of open headings there, which chunks have their path, the scores
// of the question, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));

  const read = trace.lines.map((line, index) => ramp(t, timeline.readAt[index], 0.3));
  const done = read.filter((value) => value >= 1).length;          // the lines are read in order
  const reading = read.findLastIndex((value) => value > 0);
  // The lines of the headings that are open after `done` lines: the same del and append, on line numbers.
  const open = [];
  let op = null;
  trace.lines.slice(0, done).forEach((line, index) => {
    if (!line.level) return;
    open.splice(line.level - 1);
    open.push(index);
    op = { ...timeline.ops[index], line: line.text, index, before: index ? trace.lines[index - 1].path : [], p: ramp(t, timeline.readAt[index] + 0.3, LIST_FOR) };
  });
  const lines = trace.lines.map((line, index) => ({ ...line, shown: state('intro', 0.3 + index * 0.15, 0.2), read: read[index],
    open: open.includes(index), current: index === reading && done < trace.lines.length }));

  const asked = trace.questions[0];
  const twins = [asked.plain.pick, asked.wanted];
  const chunks = trace.chunks.map((chunk, number) => {
    const line = trace.lines.findIndex((each) => each.chunk === number);
    return { ...chunk, number, line, fly: state('shipped', 0.4 + number * 0.25, FLY_FOR), copy: ramp(t, timeline.readAt[line], COPY_FOR),
      textAlpha: state('shipped', 0.4 + number * 0.25, 0.3), pathAlpha: read[line], twin: twins.includes(number) ? state('shipped', 2.2, 0.5) : 0 };
  });
  // best goes down the chunks and keeps the first of the highest: its pick changes only for a score that is higher.
  const scan = (scores, from) => {
    const winners = [];
    scores.forEach((score, n) => winners.push(n && score <= scores[winners[n - 1]] ? winners[n - 1] : n));
    const cells = scores.map((score, n) => state('question', from + n * SCAN_STEP, 0.3));
    const k = Math.max(0, cells.filter((value) => value > 0).length - 1);
    return { cells, winners, from: winners[Math.max(0, k - 1)], to: winners[k], p: state('question', from + k * SCAN_STEP, SLIDE_FOR),
      verdict: state('question', from + scores.length * SCAN_STEP, 0.3) };
  };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, lines, chunks,
    path: done ? trace.lines[done - 1].path : [], op,
    question: { ...asked, alpha: state('question', 0.3, 0.4), plainAlpha: state('question', 1.1, 0.4), headedAlpha: state('question', 2.7, 0.4),
      plainScan: scan(asked.plain.scores, 1.1), headedScan: scan(asked.headed.scores, 2.7) },
    tally: { alpha: state('tally', 0.5, 0.5), right: trace.right, wanted: trace.questions.map((entry) => entry.wanted),
      plain: trace.questions.map((entry) => entry.plain.pick), headed: trace.questions.map((entry) => entry.headed.pick) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, PAGE_X = 40, PAGE_Y = 76, PAGE_STEP = 17, CHAR = 6.3, LIST_Y = 76;
export const RIGHT = 360, CHUNK_X = 384, CHUNK_Y = 130, CHUNK_STEP = 34, ALONE_X = 770, PATH_X = 840;
export const COLOR = { ink: INK, dim: DIM, cell: CELL, green: GREEN, amber: AMBER, red: RED };
export const lineY = (index) => PAGE_Y + index * PAGE_STEP;
export const listText = (titles) => `path = [${titles.map((title) => `"${title}"`).join(', ')}]`;
export const didText = (op) => `level ${op.level}: del path[${op.level - 1}:] takes out ${op.closed.length ? op.closed.join(', ') : 'nothing'}; append adds ${op.opened}`;
export const questionLine = (text) => `question: ${text}   words shared with each chunk are on the right`;
export const tallyLine = (count, plain, headed) => `the ${count} questions get chunks ${plain.join(' ')} from the text alone, and ${headed.join(' ')} with the path`;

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
  const fall = (alpha) => DROP * (1 - ease(alpha));
  label(ctx, 'every chunk keeps the list of headings that is open above its paragraph', LEFT, 36, INK, 13);

  // The page, on the left. An open heading is green; the bar beside the line that is being read slides down from the
  // line before it.
  label(ctx, 'the page', LEFT, 58);
  const current = scene.lines.findIndex((line) => line.current);
  if (current >= 0) {
    const reached = ease(scene.lines[current].read);
    const y = current ? lerp(lineY(current - 1), lineY(current), reached) : lineY(0) - DROP * (1 - reached);
    ctx.fillStyle = CELL;
    ctx.fillRect(LEFT, y - 12, 306, PAGE_STEP);
    ctx.fillStyle = INK;
    ctx.fillRect(LEFT, y - 12, 3, PAGE_STEP);
  }
  scene.lines.forEach((line, index) => {
    const color = line.level ? (line.open ? GREEN : DIM) : INK;
    say(line.shown, line.text, PAGE_X, lineY(index) - fall(line.shown), color);
  });

  // The list of open headings, and what the last heading did to it: its title travels from the page to the end of
  // the list, and what it closed falls out.
  const started = scene.lines.some((line) => line.read > 0);
  const { op } = scene;
  if (started) {
    label(ctx, 'the open headings', RIGHT, 58);
    const moving = op && op.p < 1;
    const kept = moving ? scene.path.slice(0, -1) : scene.path;
    label(ctx, listText(kept), RIGHT, LIST_Y, GREEN);
    if (moving) {
      const e = ease(op.p);
      let x = RIGHT + 'path = ['.length * CHAR;
      op.before.forEach((title, k) => {
        if (k >= op.level - 1) say(1 - op.p, `"${title}"`, x, LIST_Y + 12 * e, GREEN);
        x += (title.length + 4) * CHAR;
      });
      const toX = RIGHT + (listText(kept).length - 1 + (kept.length ? 2 : 0)) * CHAR;
      say(1, `"${op.opened}"`, lerp(PAGE_X + op.level * CHAR, toX, e), lerp(lineY(op.index), LIST_Y, e), GREEN);
    }
    if (op) say(op.p, didText(op), RIGHT, 93 - fall(op.p), DIM);
  }

  // The chunks: the text of each travels from its paragraph on the page, and its copy of the list travels down to it.
  scene.chunks.forEach((chunk) => {
    const y = CHUNK_Y + chunk.number * CHUNK_STEP;
    say(chunk.textAlpha, String(chunk.number), RIGHT, y + 15 - fall(chunk.textAlpha), DIM);
    const copied = ease(chunk.copy);
    say(chunk.pathAlpha, `${chunk.path.join(' > ')}:`, lerp(RIGHT, CHUNK_X, copied), lerp(LIST_Y, y, copied), GREEN);
    const moved = ease(chunk.fly);
    say(chunk.textAlpha, chunk.text, lerp(PAGE_X, CHUNK_X, moved), lerp(lineY(chunk.line), y + 15, moved), INK);
    if (chunk.twin > 0) {
      ctx.globalAlpha = chunk.twin;
      ctx.strokeStyle = AMBER;
      ctx.strokeRect(CHUNK_X - 5.5, y + 3.5, 338 * ease(chunk.twin), 17);
      ctx.globalAlpha = 1;
    }
  });

  // One question, scored against every chunk both ways.
  const { question } = scene;
  if (question.alpha > 0) {
    say(question.plainAlpha, 'alone', ALONE_X, 112 - fall(question.plainAlpha), AMBER, 10.5, 'center');
    say(question.headedAlpha, 'with path', PATH_X, 112 - fall(question.headedAlpha), GREEN, 10.5, 'center');
    // Each column is scored from the top down; the box of best moves only to a higher score, and takes its color
    // when the column is done.
    const column = (alpha, x, { scores, pick }, scan, color) => {
      if (alpha <= 0) return;
      scan.cells.forEach((cell, number) => say(cell, String(scores[number]), x, CHUNK_Y + number * CHUNK_STEP + 11 - fall(cell), scan.verdict > 0 && pick === number ? INK : DIM, 10.5, 'center'));
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = scan.verdict > 0 ? color : DIM;
      ctx.strokeRect(x - 12.5, CHUNK_Y + lerp(scan.from, scan.to, ease(scan.p)) * CHUNK_STEP - 2.5, 25, 19);
      ctx.globalAlpha = 1;
    };
    column(question.plainAlpha, ALONE_X, question.plain, question.plainScan, question.plain.pick === question.wanted ? AMBER : RED);
    column(question.headedAlpha, PATH_X, question.headed, question.headedScan, GREEN);
    say(question.alpha, questionLine(question.text), LEFT, 332 - fall(question.alpha), INK);
    const tied = question.plain.scores.filter((score) => score === question.plain.scores[question.plain.pick]).length;
    const { verdict: plainDone } = question.plainScan;
    const { verdict: headedDone } = question.headedScan;
    say(plainDone, `the text alone: ${tied} chunks share ${question.plain.scores[question.plain.pick]} word each, the first of them wins, and chunk ${question.plain.pick} is the wrong one`, LEFT, 350 - fall(plainDone), AMBER);
    say(headedDone, `with its path: chunk ${question.headed.pick} shares ${question.headed.scores[question.headed.pick]} words, more than any other, and it is the one that answers`, LEFT, 368 - fall(headedDone), GREEN);
  }

  const { tally } = scene;
  say(tally.alpha, tallyLine(tally.wanted.length, tally.plain, tally.headed), LEFT, 394 - fall(tally.alpha), INK);
  say(tally.alpha, `${tally.right.plain} of ${tally.wanted.length} right from the text alone, ${tally.right.headed} of ${tally.wanted.length} with the path in front`, LEFT, 412 - fall(tally.alpha), GREEN);
  const { practiceTrace } = scene;
  say(scene.practice, `practice: join the lines of a paragraph into one chunk: ${practiceTrace.lines} lines make ${plural(practiceTrace.chunks.length, 'chunk')}, where a chunk for each line makes ${practiceTrace.perLine}`, LEFT, 436 - fall(scene.practice), AMBER);

  // The key.
  ctx.strokeStyle = RED; ctx.strokeRect(LEFT + 0.5, 452.5, 21, 12);
  label(ctx, 'a pick that is not the chunk that answers', LEFT + 30, 463);
  ctx.strokeStyle = AMBER; ctx.strokeRect(378.5, 452.5, 21, 12);
  label(ctx, 'two chunks that differ in one word once the headings are gone', 408, 463);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ limits
//
// buildTrace refuses, with the reason, a page that the captions cannot state
// truthfully or the canvas has no room for. The lesson's own page is inside
// every limit.

const PRINTABLE = /^[\x20-\x7e]*$/;
const TITLE = /^[A-Za-z0-9]+( [A-Za-z0-9]+)*$/;
const LINE_MAX = 50;              // a line of the page ends by the chunk numbers at 360 px
const LINES_MAX = 14;             // the last line keeps two lines between it and the question at 332 px
const READ_GAP = 0.7;             // a heading's title reaches the list 0.7 s after the bar reaches its line
const PRACTICE_MAX = 999999;      // three counts of six digits at most end the practice line by 840.7 px
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const hasFields = (value, fields) => isObject(value) && Object.keys(value).length === fields.length && fields.every((name) => Object.hasOwn(value, name));
const why = (reason) => { throw new RangeError(`this page cannot be drawn truthfully: ${reason}`); };
const shown = (value) => JSON.stringify(value) ?? String(value);
const ending = (length, x) => x + length * CHAR;
const ORDINAL = ['first', 'second', 'third', 'last'];

function refuseInput(data) {
  if (!hasFields(data, ['page', 'questions', 'longPage'])) why('the input is an object of exactly page, questions and longPage');
  const { page, questions, longPage } = data;
  if (typeof page !== 'string') why(`the page is ${shown(page)}: a page is text, one line for each heading or paragraph`);
  const lines = splitLines(page);
  let bad = lines.findIndex((line) => !PRINTABLE.test(line));
  if (bad >= 0) why(`line ${bad + 1} is ${shown(lines[bad])}: a page of printable characters is cut into lines and words alike by JavaScript and by Python`);
  bad = lines.findIndex((line) => !line.trim());
  if (bad >= 0) why(`line ${bad + 1} is empty: the page counts every line as a heading or a paragraph, and the bar reads each one`);
  bad = lines.findIndex((line) => line !== line.trim());
  if (bad >= 0) why(`line ${bad + 1} is ${shown(lines[bad])}: a line has no space at either end, as its chunk is the line itself, which travels from where it is drawn`);
  bad = lines.findIndex((line) => line.startsWith('#') && !(line[levelOf(line)] === ' ' && TITLE.test(line.slice(levelOf(line) + 1))));
  if (bad >= 0) why(`line ${bad + 1} is ${shown(lines[bad])}: a heading is one # for each level, a space, and a title of letters and digits in words one space apart, which the list shows in quotes`);
  let depth = 0;
  for (const line of lines.filter((each) => each.startsWith('#'))) {
    if (levelOf(line) > depth + 1) why(`the heading ${shown(line)} has level ${levelOf(line)} under ${plural(depth, 'open heading')}: a heading that skips a level sits under the last open one, and the captions take its level for its place in the list`);
    depth = levelOf(line);
  }
  bad = lines.findIndex((line) => line.length > LINE_MAX);
  if (bad >= 0) why(`line ${bad + 1} is ${lines[bad].length} characters, which end at ${ending(lines[bad].length, PAGE_X).toFixed(1)} px, past the chunk numbers at ${RIGHT}`);
  if (lines.length > LINES_MAX) why(`${lines.length} lines: the last would stand at ${lineY(lines.length - 1)} px, ${332 - lineY(lines.length - 1)} px above the question, where the page keeps two lines between them`);
  if (!(Array.isArray(questions) && questions.length && questions.every((entry) => Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string'
    && Number.isInteger(entry[1]) && entry[1] >= 0))) {
    why(`the questions are ${shown(questions)}: a list of one or more pairs, each a question and the number of the chunk that answers it`);
  }
  bad = questions.findIndex(([text]) => !(PRINTABLE.test(text) && text.trim() && text === text.trim()));
  if (bad >= 0) why(`question ${bad + 1} is ${shown(questions[bad][0])}: a question is printable characters with no space at either end`);
  if (typeof longPage !== 'string') why(`the practice page is ${shown(longPage)}: the practice page is text`);
  const long = splitLines(longPage);
  if (long.length > PRACTICE_MAX) why(`the practice page is ${long.length} lines: the practice line is drawn for a page of ${PRACTICE_MAX} lines at most, whose three counts end it by 840.7 px`);
  bad = long.findIndex((line) => !PRINTABLE.test(line));
  if (bad >= 0) why(`line ${bad + 1} of the practice page is ${shown(long[bad])}: it is printable characters, as the page is`);
}

function refuseRun(trace) {
  const { lines, chunks, questions, practice } = trace;
  if (chunks.length !== 5) why(`${plural(chunks.length, 'paragraph')}: the four stretches of reading end at paragraphs 1, 2, 4 and 5, so the page has five`);
  const far = questions.findIndex((entry) => entry.wanted >= chunks.length);
  if (far >= 0) why(`question ${far + 1} wants chunk ${questions[far].wanted}: the page has five chunks, numbered 0 to 4`);
  const at = chunks.map((chunk, number) => lines.findIndex((line) => line.chunk === number));
  const ops = opsOf(lines);
  if (at[4] !== lines.length - 1) why(`the page goes on for ${plural(lines.length - 1 - at[4], 'line')} after its last paragraph: the reading ends at the last paragraph`);
  if (at[0] === 0) why('the page opens with a paragraph: the first stretch appends headings until the first paragraph gets a copy of the list');
  const early = ops.slice(0, at[0]).find((op) => op.closed.length);
  if (early) why(`the heading ${early.opened} closes ${listed(early.closed)} before the first paragraph: the first stretch only appends`);
  if (at[1] - at[0] !== 2) why(`${plural(at[1] - at[0] - 1, 'line')} between the first two paragraphs: the second stretch is one heading and the paragraph that gets its copy`);
  if (!ops[at[0] + 1].closed.length) why(`the heading ${ops[at[0] + 1].opened} after the first paragraph closes nothing: the caption says it first deletes what is open at its level or deeper`);
  const third = ops[at[1] + 1];
  if (!third) why('the third paragraph follows the second: the third stretch opens with a heading');
  if (third.closed.length < 2) why(`the heading ${third.opened} closes ${plural(third.closed.length, 'heading')}: the caption says it closes two or more at once`);
  const over = ops.slice(at[1] + 2, at[3]).find((op) => op && op.level <= third.level);
  if (over) why(`the heading ${over.opened} at level ${over.level} closes ${third.opened} before the fourth paragraph: the caption says the paragraphs under ${third.opened} get paths that start ${lines[at[1] + 1].path.join(', ')}`);
  const fourth = ops[at[3] + 1];
  if (!fourth) why('the fifth paragraph follows the fourth: the last stretch opens with a heading');
  if (fourth.level !== 1) why(`the heading ${fourth.opened} after the fourth paragraph has level ${fourth.level}: the caption says it closes everything that was open, as a heading of level 1 does`);
  [[0, at[0]], [at[0] + 1, at[1]], [at[1] + 1, at[3]], [at[3] + 1, at[4]]].forEach(([from, to], index) => {
    const gap = (DURATION.walk[index] - 1.0) / (to - from + 1);
    if (gap < READ_GAP) why(`the ${ORDINAL[index]} stretch is ${to - from + 1} lines: in its step of ${DURATION.walk[index]} s the bar would come to a line ${gap.toFixed(2)} s after the one before, sooner than the ${READ_GAP} s a heading's title takes to reach the list`);
  });
  const asked = questions[0];
  const top = Math.max(...asked.plain.scores);
  const tops = asked.plain.scores.flatMap((score, number) => (score === top ? [number] : []));
  if (!(top === 1 && tops.length === 2 && tops[1] === asked.wanted)) {
    why(`the first question shares at most ${plural(top, 'word')} with the text of a chunk, chunks ${tops.join(' and ')} share that many, and chunk ${asked.wanted} answers it: the captions say the text alone shares 1 word with two chunks, and the first of them wins though it is not the one that answers`);
  }
  const [wrong, wanted] = [chunks[tops[0]], chunks[tops[1]]];
  const only = (a, b) => [...words(a.text)].filter((word) => !words(b.text).has(word)).length;
  if (only(wrong, wanted) !== 1 || only(wanted, wrong) !== 1) why(`the texts of chunks ${tops[0]} and ${tops[1]} differ in ${only(wrong, wanted)} and ${only(wanted, wrong)} words: the caption says the two differ in one word`);
  const [a, b] = [wrong.path, wanted.path];
  if (!(a.length === b.length && a.length >= 3 && a[1] !== b[1] && a.every((title, index) => index === 1 || title === b[index]))) {
    why(`the paths of chunks ${tops[0]} and ${tops[1]} are ${a.join(' > ') || 'empty'} and ${b.join(' > ') || 'empty'}: the captions tell the two apart by the second heading of each path alone, under a last heading they share`);
  }
  if (!TOPICS.has(b.at(-1))) why(`the two chunks are under ${b.at(-1)}: the caption calls them the chunks about a heading it knows in the singular: ${[...TOPICS.keys()].join(', ')}`);
  const about = chunks.filter((chunk) => chunk.path.includes(b.at(-1))).length;
  if (about !== 2) why(`${about} chunks have ${b.at(-1)} in their paths: the captions speak of the two chunks about ${TOPICS.get(b.at(-1))[0]}, the two that differ in one word`);
  const headed = asked.headed.scores;
  if (!(asked.headed.pick === asked.wanted && headed[asked.wanted] >= 2 && headed.filter((score) => score === Math.max(...headed)).length === 1)) {
    why(`with its path the first question gets chunk ${asked.headed.pick}, which shares ${plural(headed[asked.headed.pick], 'word')}, and chunk ${asked.wanted} shares ${headed[asked.wanted]}: the captions say the chunk that answers shares two words or more, more than any other`);
  }
  const miss = questions.findIndex((entry) => entry.headed.pick !== entry.wanted);
  if (miss >= 0) why(`with the path question ${miss + 1} gets chunk ${questions[miss].headed.pick}, and chunk ${questions[miss].wanted} answers it: the caption says all of them are right with the path in front`);
  if (!questions.some((entry) => entry.plain.pick === entry.wanted && entry.plain.scores.filter((score) => score === Math.max(...entry.plain.scores)).length > 1)) {
    why('no question that the text alone gets right is won by a tie: the caption counts those that only the order of the page decided, one or more');
  }
  if (!(practice.chunks.length < practice.perLine)) why(`the practice page gives ${plural(practice.chunks.length, 'chunk')} for its ${plural(practice.perLine, 'line')} of text: the caption says joining the lines of a paragraph gives fewer chunks than one for each line`);
  const widest = lines.map((line) => listText(line.path)).reduce((most, text) => (text.length > most.length ? text : most), '');
  if (ending(widest.length, RIGHT) > W - LEFT) why(`the list ${widest} is ${widest.length} characters, which end at ${ending(widest.length, RIGHT).toFixed(1)} px, past ${W - LEFT}`);
  for (const op of ops.filter(Boolean)) {
    const did = didText(op);
    if (ending(did.length, RIGHT) > W - LEFT) why(`the line of what the heading ${op.opened} did is ${did.length} characters, which end at ${ending(did.length, RIGHT).toFixed(1)} px, past ${W - LEFT}`);
  }
  chunks.forEach((chunk, number) => {
    const length = `${chunk.path.join(' > ')}:`.length;
    if (ending(length, CHUNK_X) > ALONE_X - 12.5) why(`the path of chunk ${number} is ${length} characters, which end at ${ending(length, CHUNK_X).toFixed(1)} px, under the box of the scores at ${ALONE_X - 12.5}`);
  });
  const line = questionLine(asked.text);
  if (ending(line.length, LEFT) > W - LEFT) why(`the line of the first question is ${line.length} characters, which end at ${ending(line.length, LEFT).toFixed(1)} px, past ${W - LEFT}`);
  const picks = tallyLine(questions.length, questions.map((entry) => entry.plain.pick), questions.map((entry) => entry.headed.pick));
  if (ending(picks.length, LEFT) > W - LEFT) why(`the line of the picks is ${picks.length} characters, which end at ${ending(picks.length, LEFT).toFixed(1)} px, past ${W - LEFT}`);
}

function refusePace(trace) {
  const fastest = Math.max(...buildTimeline(trace).beats.map((beat) => beat.caption.length / beat.duration));
  if (fastest > 60) why(`a caption would be read at ${fastest.toFixed(1)} characters a second, more than the 60 the captions keep to`);
}
// Within the limits above no caption is read faster than 56.6 characters a
// second, so refusePace turns away nothing the other limits let through. The
// fastest is the question's: a first question of 75 characters (its line ends
// at 865.9 px), second headings of 28 and 23 characters for the two twins, and
// the two chunks about pickup. The wrong twin is chunk 0 or 1, so its second
// heading opens while the first stretch only appends, and the line of what that
// did ends at 870.3 px; the heading of level 1 after the right twin takes out
// its path, and the line of what that did ends at 870.3 px as well.
