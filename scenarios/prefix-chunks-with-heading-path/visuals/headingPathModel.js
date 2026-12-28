// The lesson's animation, without a DOM: the same chunks_with_paths,
// with_heading, words, and best as solution.py (and the practice answer's
// paragraph_chunks), run on the same page (python/fixtures/page.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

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
  return {
    lines,
    chunks: chunks.map(([path, text]) => ({ path, text, headed: withHeading([path, text]) })),
    questions,
    right: { plain: questions.filter((entry) => entry.plain.pick === entry.wanted).length, headed: questions.filter((entry) => entry.headed.pick === entry.wanted).length },
    words: { text: plain.reduce((sum, text) => sum + count(text), 0), path: chunks.reduce((sum, [path]) => sum + count(path.join(' ')), 0) },
    practice: { lines: splitLines(data.longPage).length, perLine: chunksWithPaths(data.longPage).length,
      chunks: paragraphChunks(data.longPage).map(([path, text]) => ({ path, text })) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The page, what shipped, four
// stretches of reading (each ends at the chunk named in WALK_ENDS), one
// question asked both ways, all the questions, and the practice variation.
const DURATION = { intro: 4.0, shipped: 4.4, walk: [4.6, 4.2, 4.8, 3.6], question: 5.0, tally: 4.2, practice: 4.0 };
const WALK_ENDS = [0, 1, 3, 4];

export function buildTimeline(trace) {
  const { lines, chunks, questions, right, practice } = trace;
  const beats = [];
  let t = 0;
  const push = (kind, duration, caption, extra = {}) => { beats.push({ kind, caption, start: t, duration, ...extra }); t += duration; };
  // What every heading does to the list: the titles it takes out, and the one it appends.
  const ops = lines.map((line, index) => (line.level
    ? { level: line.level, closed: (index ? lines[index - 1].path : []).slice(line.level - 1), opened: line.path.at(-1) }
    : null));
  const asked = questions[0];
  const wrong = chunks[asked.plain.pick];
  const wanted = chunks[asked.wanted];
  const only = (a, b) => [...words(a.text)].filter((word) => !words(b.text).has(word));
  const headings = lines.filter((line) => line.level).length;
  push('intro', DURATION.intro, `A help page of ${lines.length} lines: ${headings} headings and ${chunks.length} paragraphs. A heading starts with one # for each level.`);
  push('shipped', DURATION.shipped, `What shipped made one chunk of each paragraph and threw the headings away. Now the two chunks about refunds differ in one word: ${only(wrong, wanted)[0]} or ${only(wanted, wrong)[0]}.`);

  const readAt = [];
  let from = 0;
  WALK_ENDS.forEach((last, index) => {
    const to = lines.findIndex((line) => line.chunk === last);
    const first = ops[from];
    const name = `The heading ${first.opened}`;
    const caption = [
      `Read the page from the top and keep the open headings in a list. Each heading is appended, and the first paragraph gets a copy of the list: ${lines[to].path.join(', ')}.`,
      `${name} has level ${first.level}, so it first deletes what is open at level ${first.level} or deeper: ${first.closed.join(' and ')}. Then it is appended, and the next paragraph gets its copy.`,
      `${name} has level ${first.level}, and it closes ${first.closed.length} headings at once: ${first.closed.join(' and ')}. The paragraphs under it get paths that start ${lines[from].path.join(', ')}.`,
      `${name} has level ${first.level} and closes everything that was open. The last paragraph gets ${lines[to].path.join(', ')}.`,
    ][index];
    const every = (DURATION.walk[index] - 1.0) / (to - from + 1);
    for (let line = from; line <= to; line += 1) readAt[line] = t + 0.5 + (line - from) * every;
    push('walk', DURATION.walk[index], caption, { from, to });
    from = to + 1;
  });

  const lucky = questions.filter((entry) => entry.plain.pick === entry.wanted
    && entry.plain.scores.filter((score) => score === Math.max(...entry.plain.scores)).length > 1).length;
  push('question', DURATION.question, `Ask: ${asked.text} The text alone shares ${asked.plain.scores[asked.wanted]} word with both refund chunks, and the first wins: the wrong one, under the heading ${wrong.path[1]}. With its path, the chunk under ${wanted.path[1]} shares ${asked.headed.scores[asked.wanted]}.`);
  push('tally', DURATION.tally, `Over all ${questions.length} questions the text alone finds ${right.plain}, and ${lucky} of those only by a tie that the order of the page decided. With the path in front, all ${right.headed} are right.`);
  push('practice', DURATION.practice, `Practice variation: join the lines of one paragraph into one chunk. A page of ${practice.lines} lines then gives ${practice.chunks.length} chunks, where one chunk for each line makes ${practice.perLine}.`);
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
    if (op) say(op.p, `level ${op.level}: del path[${op.level - 1}:] takes out ${op.closed.length ? op.closed.join(', ') : 'nothing'}; append adds ${op.opened}`, RIGHT, 93 - fall(op.p), DIM);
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
    say(question.alpha, `question: ${question.text}   words shared with each chunk are on the right`, LEFT, 332 - fall(question.alpha), INK);
    const tied = question.plain.scores.filter((score) => score === question.plain.scores[question.plain.pick]).length;
    const { verdict: plainDone } = question.plainScan;
    const { verdict: headedDone } = question.headedScan;
    say(plainDone, `the text alone: ${tied} chunks share ${question.plain.scores[question.plain.pick]} word each, the first of them wins, and chunk ${question.plain.pick} is the wrong one`, LEFT, 350 - fall(plainDone), AMBER);
    say(headedDone, `with its path: chunk ${question.headed.pick} shares ${question.headed.scores[question.headed.pick]} words, more than any other, and it is the one that answers`, LEFT, 368 - fall(headedDone), GREEN);
  }

  const { tally } = scene;
  say(tally.alpha, `the ${tally.wanted.length} questions get chunks ${tally.plain.join(' ')} from the text alone, and ${tally.headed.join(' ')} with the path`, LEFT, 394 - fall(tally.alpha), INK);
  say(tally.alpha, `${tally.right.plain} of ${tally.wanted.length} right from the text alone, ${tally.right.headed} of ${tally.wanted.length} with the path in front`, LEFT, 412 - fall(tally.alpha), GREEN);
  const { practiceTrace } = scene;
  say(scene.practice, `practice: join the lines of a paragraph into one chunk: ${practiceTrace.lines} lines make ${practiceTrace.chunks.length} chunks, where a chunk for each line makes ${practiceTrace.perLine}`, LEFT, 436 - fall(scene.practice), AMBER);

  // The key.
  ctx.strokeStyle = RED; ctx.strokeRect(LEFT + 0.5, 452.5, 21, 12);
  label(ctx, 'a pick that is not the chunk that answers', LEFT + 30, 463);
  ctx.strokeStyle = AMBER; ctx.strokeRect(378.5, 452.5, 21, 12);
  label(ctx, 'two chunks that differ in one word once the headings are gone', 408, 463);
  ctx.globalAlpha = 1;
}
