// The lesson's animation, without a DOM: the same chunks_with_paths,
// with_heading, words, and best as solution.py (and the practice answer's
// paragraph_chunks), run on the same page (python/fixtures/page.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
    op = { ...timeline.ops[index], line: line.text };
  });
  const lines = trace.lines.map((line, index) => ({ ...line, shown: state('intro', 0.3 + index * 0.15, 0.2), read: read[index],
    open: open.includes(index), current: index === reading && done < trace.lines.length }));

  const asked = trace.questions[0];
  const twins = [asked.plain.pick, asked.wanted];
  const chunks = trace.chunks.map((chunk, number) => ({ ...chunk, number,
    textAlpha: state('shipped', 0.4 + number * 0.25, 0.3),
    pathAlpha: read[trace.lines.findIndex((line) => line.chunk === number)],
    twin: twins.includes(number) ? state('shipped', 2.2, 0.5) : 0 }));

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, lines, chunks,
    path: done ? trace.lines[done - 1].path : [], op,
    question: { ...asked, alpha: state('question', 0.3, 0.4), plainAlpha: state('question', 1.1, 0.4), headedAlpha: state('question', 2.7, 0.4) },
    tally: { alpha: state('tally', 0.5, 0.5), right: trace.right, wanted: trace.questions.map((entry) => entry.wanted),
      plain: trace.questions.map((entry) => entry.plain.pick), headed: trace.questions.map((entry) => entry.headed.pick) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, PAGE_X = 40, PAGE_Y = 76, PAGE_STEP = 17;
const RIGHT = 360, CHUNK_X = 384, CHUNK_Y = 130, CHUNK_STEP = 34, ALONE_X = 770, PATH_X = 840;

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
  label(ctx, 'every chunk keeps the list of headings that is open above its paragraph', LEFT, 36, INK, 13);

  // The page, on the left. An open heading is green; the line that is being read has a bar beside it.
  label(ctx, 'the page', LEFT, 58);
  scene.lines.forEach((line, index) => {
    if (line.shown <= 0) return;
    const y = PAGE_Y + index * PAGE_STEP;
    if (line.current) {
      ctx.fillStyle = CELL;
      ctx.fillRect(LEFT, y - 12, 306, PAGE_STEP);
      ctx.fillStyle = INK;
      ctx.fillRect(LEFT, y - 12, 3, PAGE_STEP);
    }
    const color = line.level ? (line.open ? GREEN : DIM) : INK;
    say(line.shown, line.text, PAGE_X, y, color);
  });

  // The list of open headings, and what the last heading did to it.
  const started = scene.lines.some((line) => line.read > 0);
  if (started) {
    label(ctx, 'the open headings', RIGHT, 58);
    label(ctx, `path = [${scene.path.map((title) => `"${title}"`).join(', ')}]`, RIGHT, 76, GREEN);
    if (scene.op) {
      const { level, closed, opened } = scene.op;
      label(ctx, `level ${level}: del path[${level - 1}:] takes out ${closed.length ? closed.join(', ') : 'nothing'}; append adds ${opened}`, RIGHT, 93);
    }
  }

  // The chunks: the path each one carries, and its text.
  scene.chunks.forEach((chunk) => {
    const y = CHUNK_Y + chunk.number * CHUNK_STEP;
    say(chunk.textAlpha, String(chunk.number), RIGHT, y + 15, DIM);
    say(chunk.pathAlpha, `${chunk.path.join(' > ')}:`, CHUNK_X, y, GREEN);
    say(chunk.textAlpha, chunk.text, CHUNK_X, y + 15, INK);
    if (chunk.twin > 0) {
      ctx.globalAlpha = chunk.twin;
      ctx.strokeStyle = AMBER;
      ctx.strokeRect(CHUNK_X - 5.5, y + 3.5, 338, 17);
      ctx.globalAlpha = 1;
    }
  });

  // One question, scored against every chunk both ways.
  const { question } = scene;
  if (question.alpha > 0) {
    say(question.plainAlpha, 'alone', ALONE_X, 112, AMBER, 10.5, 'center');
    say(question.headedAlpha, 'with path', PATH_X, 112, GREEN, 10.5, 'center');
    scene.chunks.forEach((chunk) => {
      const y = CHUNK_Y + chunk.number * CHUNK_STEP + 11;
      const cell = (alpha, x, scores, pick, color) => {
        if (alpha <= 0) return;
        ctx.globalAlpha = alpha;
        if (pick === chunk.number) {
          ctx.strokeStyle = color;
          ctx.strokeRect(x - 12.5, y - 13.5, 25, 19);
        }
        label(ctx, String(scores[chunk.number]), x, y, pick === chunk.number ? INK : DIM, 10.5, 'center');
        ctx.globalAlpha = 1;
      };
      cell(question.plainAlpha, ALONE_X, question.plain.scores, question.plain.pick, question.plain.pick === question.wanted ? AMBER : RED);
      cell(question.headedAlpha, PATH_X, question.headed.scores, question.headed.pick, GREEN);
    });
    say(question.alpha, `question: ${question.text}   words shared with each chunk are on the right`, LEFT, 332, INK);
    const tied = question.plain.scores.filter((score) => score === question.plain.scores[question.plain.pick]).length;
    say(question.plainAlpha, `the text alone: ${tied} chunks share ${question.plain.scores[question.plain.pick]} word each, the first of them wins, and chunk ${question.plain.pick} is the wrong one`, LEFT, 350, AMBER);
    say(question.headedAlpha, `with its path: chunk ${question.headed.pick} shares ${question.headed.scores[question.headed.pick]} words, more than any other, and it is the one that answers`, LEFT, 368, GREEN);
  }

  const { tally } = scene;
  say(tally.alpha, `the ${tally.wanted.length} questions get chunks ${tally.plain.join(' ')} from the text alone, and ${tally.headed.join(' ')} with the path`, LEFT, 394, INK);
  say(tally.alpha, `${tally.right.plain} of ${tally.wanted.length} right from the text alone, ${tally.right.headed} of ${tally.wanted.length} with the path in front`, LEFT, 412, GREEN);
  const { practiceTrace } = scene;
  say(scene.practice, `practice: join the lines of a paragraph into one chunk: ${practiceTrace.lines} lines make ${practiceTrace.chunks.length} chunks, where a chunk for each line makes ${practiceTrace.perLine}`, LEFT, 436, AMBER);

  // The key.
  ctx.strokeStyle = RED; ctx.strokeRect(LEFT + 0.5, 452.5, 21, 12);
  label(ctx, 'a pick that is not the chunk that answers', LEFT + 30, 463);
  ctx.strokeStyle = AMBER; ctx.strokeRect(378.5, 452.5, 21, 12);
  label(ctx, 'two chunks that differ in one word once the headings are gone', 408, 463);
  ctx.globalAlpha = 1;
}
