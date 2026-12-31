// The lesson's animation, without a DOM: the same words, lcs_table, f1,
// rouge_l, and overlap as solution.py (and the practice answer's lcs_words),
// run on the same texts (python/fixtures/texts.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift. The same model draws the further texts of
// python/fixtures/alternate-inputs.json, and refuses any texts whose captions it
// cannot state truthfully or whose picture would not fit.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// words from solution.py: lower case, without the punctuation around a word.
export const words = (text) => text.toLowerCase().split(/\s+/).map((piece) => piece.replace(/^[.,:;!?]+|[.,:;!?]+$/g, '')).filter(Boolean);

// lcs_table from solution.py: the entry in row i and column j is the length
// of the longest common subsequence of the first i and the first j items.
export function lcsTable(first, second) {
  const table = [];
  for (let i = 0; i <= first.length; i += 1) table.push(Array(second.length + 1).fill(0));
  for (let i = 1; i <= first.length; i += 1) {
    for (let j = 1; j <= second.length; j += 1) {
      table[i][j] = first[i - 1] === second[j - 1] ? table[i - 1][j - 1] + 1 : Math.max(table[i - 1][j], table[i][j - 1]);
    }
  }
  return table;
}

// f1 from solution.py: the harmonic mean of precision and recall, from a count of matches.
export function f1(matched, candidateLength, referenceLength) {
  if (matched === 0) return 0;
  const precision = matched / candidateLength;
  const recall = matched / referenceLength;
  return 2 * precision * recall / (precision + recall);
}

// The words two lists share wherever they stand; a word counts as often as both have it.
export function shared(ours, theirs) {
  const left = [...theirs];
  let matched = 0;
  for (const word of ours) {
    const place = left.indexOf(word);
    if (place >= 0) { left.splice(place, 1); matched += 1; }
  }
  return matched;
}

// The last entry of the last row: the count for the whole of both lists.
export const longest = (first, second) => lcsTable(first, second)[first.length][second.length];

// rouge_l and overlap from solution.py.
export const rougeL = (candidate, reference) => { const ours = words(candidate); const theirs = words(reference); return f1(longest(ours, theirs), ours.length, theirs.length); };
export const overlap = (candidate, reference) => { const ours = words(candidate); const theirs = words(reference); return f1(shared(ours, theirs), ours.length, theirs.length); };

// The entries a walk back through the table visits, by the rule of
// practice_answer.py: take a word where the two are the same, and otherwise
// go up when the entry above is at least as large as the entry to the left.
export function walkBack(first, second) {
  const table = lcsTable(first, second);
  let i = first.length;
  let j = second.length;
  const cells = [];
  while (i > 0 && j > 0) {
    cells.push([i, j]);
    if (first[i - 1] === second[j - 1]) { i -= 1; j -= 1; } else if (table[i - 1][j] >= table[i][j - 1]) i -= 1; else j -= 1;
  }
  return cells;
}

// lcs_words from practice_answer.py: the longest common subsequence itself.
export const lcsWords = (first, second) => walkBack(first, second).filter(([i, j]) => first[i - 1] === second[j - 1]).map(([i]) => first[i - 1]).reverse();

// ------------------------------------------------------------------ limits

// The figure draws any reference and summaries whose captions stay true and whose picture fits. buildTrace refuses
// every other input with the first limit it breaks, in words that say what would go wrong.
export const PREFIX = 'these summaries cannot be drawn truthfully: ';
export const FIELDS = ['reference', 'candidates', 'focus'];
export const CANDIDATE_FIELDS = ['name', 'text'];
export const CANDIDATES_MIN = 3;      // the captions count all the summaries, and name the close one and the swapped one beside the one in the table
export const CANDIDATES_MAX = 6;      // the sixth row of the list rises from 328 px to 318, 11.5 px above the line of the rule; a seventh would rise through it
export const NAME_MAX = 9;            // a name of 9 letters ends at 746.7 px, 9.3 px before the overlaps at 756
export const WORDS_MIN = 3;           // words of the reference: the first two rows fill in the step of the rule, and the next step fills the rows after them
export const WORDS_MAX = 10;          // ten columns end at 660 px, 30 px before the panel at 690, and ten rows at 318, 23.8 px above the line of the rule
export const WORD_MAX = 12;           // a word of 12 characters, right-aligned at 88 px as it slides in, starts at 12.4 px
export const PAIR_MAX = 13;           // two neighboring words of 13 characters keep 9.05 px apart across the top, as customer and asked do
export const SUMMARY_MAX = 40;        // words of a summary: with 10 in the reference at most 50 in all, under 64, so that no score is halfway at four decimals
export const PACE = 60;               // characters a second that a caption can be read at
const NAME = /^[a-z]+$/;
const TEXT = /^[\x20-\x7e]*$/;

const refuse = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const shown = (value) => JSON.stringify(value) ?? String(value);
const isText = (value) => typeof value === 'string' && TEXT.test(value);
// The same words as the reference, every one as often, in another order.
const rearranged = (ours, reference) => ours.join(' ') !== reference.join(' ') && [...ours].sort().join(' ') === [...reference].sort().join(' ');

function refuseInput(data) {
  if (!keyed(data, FIELDS)) refuse(`the input holds exactly ${FIELDS.slice(0, -1).join(', ')} and ${FIELDS.at(-1)}`);
  const { reference, candidates, focus } = data;
  if (!isText(reference)) refuse(`the reference is ${shown(reference)}: one line of printable ASCII characters, which words splits and lowers as solution.py does`);
  if (!(Array.isArray(candidates) && candidates.length >= CANDIDATES_MIN && candidates.length <= CANDIDATES_MAX)) {
    refuse(`the summaries are ${Array.isArray(candidates) ? `${candidates.length}` : shown(candidates)}: a list of ${CANDIDATES_MIN} to ${CANDIDATES_MAX}, as the captions name the close one and the swapped one beside the one in the table, and a seventh row of the list would rise through the line of the rule`);
  }
  const odd = candidates.find((entry) => !keyed(entry, CANDIDATE_FIELDS));
  if (odd !== undefined) refuse(`a summary is ${shown(odd)}: each holds exactly ${CANDIDATE_FIELDS.join(' and ')}`);
  const badName = candidates.find((entry) => typeof entry.name !== 'string' || !NAME.test(entry.name) || entry.name.length > NAME_MAX);
  if (badName) refuse(`a summary has the name ${shown(badName.name)}: letters a to z, at most ${NAME_MAX}, as a name of 9 ends 9.3 px before the overlaps in the list`);
  const names = candidates.map((entry) => entry.name);
  const twice = names.find((name, index) => names.indexOf(name) !== index);
  if (twice !== undefined) refuse(`two summaries are named ${twice}: one, as the captions find each by its name`);
  if (!names.includes('close')) refuse('no summary is named close: the captions compare the others with the close one');
  if (!names.includes('swapped')) refuse('no summary is named swapped: the limit the captions state is the swapped one');
  if (!(typeof focus === 'string' && names.includes(focus))) refuse(`the summary in the table is ${shown(focus)}: one of the names, ${names.join(', ')}`);
  const badText = candidates.find((entry) => !isText(entry.text));
  if (badText) refuse(`the text of ${badText.name} is ${shown(badText.text)}: one line of printable ASCII characters, which words splits and lowers as solution.py does`);
}

// The words of the texts, as the table and the captions use them.
function refuseWords(data, reference) {
  if (reference.length < WORDS_MIN || reference.length > WORDS_MAX) {
    refuse(`the reference has ${reference.length} words: ${WORDS_MIN} to ${WORDS_MAX}, as the step after the rule fills the rows after the first two, and an eleventh column would end at 710 px, past the panel at 690`);
  }
  const long = reference.find((word) => word.length > WORD_MAX);
  if (long !== undefined) refuse(`the reference has the word ${long}, ${long.length} characters: at most ${WORD_MAX}, as a word of 12 down the side starts at 12.4 px while it slides in`);
  const close = reference.findIndex((word, index) => index > 0 && reference[index - 1].length + word.length > PAIR_MAX);
  if (close >= 0) {
    refuse(`the reference has ${reference[close - 1]} and ${reference[close]} side by side, ${reference[close - 1].length + reference[close].length} characters: at most ${PAIR_MAX} together, as across the top two words of 13 keep 9.05 px apart, and of 14 only 5.9`);
  }
  const wordy = data.candidates.find((entry) => words(entry.text).length < 1 || words(entry.text).length > SUMMARY_MAX);
  if (wordy) {
    refuse(`the summary ${wordy.name} has ${words(wordy.text).length} words: 1 to ${SUMMARY_MAX}, so that with the reference it has fewer than 64 and no score lands halfway between two values of four decimals, where JavaScript and Python round apart`);
  }
  const textOf = (name) => words(data.candidates.find((entry) => entry.name === name).text);
  if (!rearranged(textOf(data.focus), reference)) refuse(`the summary in the table, ${data.focus}, does not have the reference's words in another order: the first caption says it has`);
  if (!rearranged(textOf('swapped'), reference)) refuse("the swapped summary does not have the reference's words in another order: the captions say its order changes the meaning");
}

// The scores, as the captions state them.
function refuseModel(trace) {
  const halfway = trace.candidates.find((entry) => entry.overlap.endsWith('50') || entry.rougeL.endsWith('50'));
  if (halfway) refuse(`a score of ${halfway.name} is ${halfway.overlap.endsWith('50') ? halfway.overlap : halfway.rougeL} at four decimals: rounded again to two it could differ from what solution.py prints`);
  const byName = Object.fromEntries(trace.candidates.map((entry) => [entry.name, entry]));
  if (two(byName.close.overlap) === '1.00') refuse('the close summary has a word overlap of 1.00: below it, as the captions put the full ones above the close one');
  const lows = trace.candidates.map((entry) => two(entry.rougeL));
  const low = lows.reduce((best, value) => (Number(value) < Number(best) ? value : best));
  if (lows.filter((value) => value === low).length !== 1) refuse(`${lows.filter((value) => value === low).length} summaries have the lowest ROUGE-L, ${low}: one, as the captions name the one put last`);
  if (two(byName.swapped.rougeL) !== two(byName.close.rougeL)) {
    refuse(`the swapped summary has a ROUGE-L of ${two(byName.swapped.rougeL)} and the close one ${two(byName.close.rougeL)}: the same, as the captions say it scores like the close one`);
  }
}

function refusePace(timeline) {
  const fast = timeline.beats.find((beat) => beat.caption.length / beat.duration > PACE);
  if (fast) refuse(`the caption of the step ${fast.kind} is read at ${(fast.caption.length / fast.duration).toFixed(1)} characters a second: at most ${PACE}`);
}

export function buildTrace(data) {
  refuseInput(data);
  const reference = words(data.reference);
  refuseWords(data, reference);
  const candidates = data.candidates.map(({ name, text }) => {
    const ours = words(text);
    return { name, text, words: ours, shared: shared(ours, reference), inOrder: longest(ours, reference),
      overlap: overlap(text, data.reference).toFixed(4), rougeL: rougeL(text, data.reference).toFixed(4), named: lcsWords(ours, reference) };
  });
  const focus = words(data.candidates.find((entry) => entry.name === data.focus).text);
  const trace = { reference: data.reference, referenceWords: reference, candidates, focus: data.focus, table: lcsTable(focus, reference), path: walkBack(focus, reference) };
  refuseModel(trace);
  refusePace(buildTimeline(trace));
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two texts, what shipped,
// the rule on the first two rows, the rest of the table, the score, every
// summary, a limit, and the practice variation.
const DURATION = { intro: 4.2, shipped: 4.0, rule: 4.8, fill: 4.6, result: 4.2, all: 4.2, limit: 4.2, practice: 4.4 };
const FLY = 0.16;               // seconds a new entry of the first two rows takes to come from the neighbor it follows from
// The table is filled entry by entry: slowly for its first two rows, and then quickly.
const SLOW_ROWS = 2;

const two = (text) => Number(text).toFixed(2);
const list = (items) => (items.length > 2 ? `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}` : items.join(' and '));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { candidates, referenceWords } = trace;
  const focus = candidates.find((entry) => entry.name === trace.focus);
  const byName = Object.fromEntries(candidates.map((entry) => [entry.name, entry]));
  const full = candidates.filter((entry) => two(entry.overlap) === '1.00').map((entry) => entry.name);
  const lowest = [...candidates].sort((a, b) => Number(a.rougeL) - Number(b.rougeL))[0];
  push('intro', `A reference, across the top, and a summary with the same ${referenceWords.length} words in another order, down the side.`);
  push('shipped', `What shipped asks how many words the two have in common, wherever they stand: ${focus.shared} of ${focus.words.length}, so the word overlap is ${two(focus.overlap)}.`);
  push('rule', 'The table is filled row by row. An entry looks at one word of each text. Same words: the entry up and to the left, plus 1. Other words: the larger of the entry above and the entry to the left.');
  push('fill', 'Every entry is the answer for the words before it: how many of them the two texts have in common in the same order.');
  push('result', `The last entry is ${focus.inOrder}. That is ${focus.inOrder} of the summary's ${focus.words.length} words, and ${focus.inOrder} of the reference's ${referenceWords.length}: ROUGE-L is ${two(focus.rougeL)}.`);
  push('all', `All ${candidates.length} summaries. Word overlap gives ${list(full.map((name) => `the ${name} one`))} ${two(byName[full[0]].overlap)}, above the close one. ROUGE-L puts the ${lowest.name} one last, at ${two(lowest.rougeL)}.`);
  push('limit', `A limit: the swapped summary changes the meaning, and still scores ${two(byName.swapped.rougeL)}, like the close one. Order is not meaning.`);
  push('practice', `Practice variation: walk back from the last entry, and take a word wherever the two are the same: ${focus.named.join(', ')}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how many entries of the table are
// filled, how far the walk back has come, which scores are on show, and the
// caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const focus = trace.candidates.find((entry) => entry.name === trace.focus);
  const columns = trace.referenceWords.length;
  const rows = focus.words.length;
  const slow = SLOW_ROWS * columns;
  // The entries below the first row and right of the first column, counted row by row.
  const slowFilled = Math.floor(state('rule', 0.6, 4.0) * slow + 1e-9);
  const filled = slowFilled + Math.floor(state('fill', 0.4, 3.8) * (rows * columns - slow) + 1e-9);
  // While the first two rows fill, the newest entry comes from the neighbor it follows from: how far it has come.
  const arriving = beat.kind === 'rule' && slowFilled > 0 ? ramp(local, 0.6 + (4.0 * slowFilled) / slow, FLY) : 1;
  const walk = state('practice', 0.5, 2.6) * trace.path.length;      // how far along the walk back, in entries
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, table: trace.table, rowWords: focus.words, columnWords: trace.referenceWords,
    headers: state('intro', 0.3, 0.5), rowsShown: focus.words.map((_, index) => state('intro', 1.0 + index * 0.15, 0.3)), grid: state('intro', 2.6, 0.5),
    rowsIn: focus.words.map((_, index) => state('intro', 1.0 + index * 0.15, 0.5)),
    filled, arriving, total: rows * columns, last: state('result', 0.4, 0.4), countFly: state('result', 0.8, 0.45),
    focus: { ...focus, sharedShown: state('shipped', 0.6, 0.4), overlapShown: state('shipped', 1.6, 0.4), inOrderShown: state('result', 1.2, 0.4), scoreShown: state('result', 2.2, 0.4) },
    candidates: trace.candidates.map((entry, index) => ({ ...entry, shown: state('all', 0.4 + index * 0.5, 0.4) })),
    limit: state('limit', 0.5, 0.5),
    path: trace.path, walk, walked: Math.floor(walk + 1e-9), named: state('practice', 3.3, 0.4),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', TINT = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
export const TABLE_X = 112, TABLE_Y = 78, CELL_W = 50, CELL_H = 22, PANEL_X = 690;
export const SLIDE = 16, RISE = 10;     // a word of the summary slides in from the left; a row of the list rises into place
export const COUNT_Y = 152;             // the line of the panel that the count in the last entry goes to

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
  const { table, rowWords, columnWords, focus } = scene;
  const columns = columnWords.length;
  const cellX = (j) => TABLE_X + j * CELL_W;
  const cellY = (i) => TABLE_Y + i * CELL_H;
  label(ctx, 'words in common, in the same order: a table counts them', LEFT, 30, INK, 13);

  // The words of the reference across the top, and of the summary down the side.
  columnWords.forEach((word, index) => say(scene.headers, word, cellX(index + 1) + CELL_W / 2, 70, INK, 10.5, 'center'));
  rowWords.forEach((word, index) => say(scene.rowsShown[index], word, TABLE_X - 8 - SLIDE * (1 - ease(scene.rowsIn[index])), cellY(index + 1) + 15, INK, 10.5, 'right'));
  // The neighbor an entry follows from: up and to the left for the same words, else the larger of above and left.
  const sourceOf = (i, j) => (rowWords[i - 1] === columnWords[j - 1] ? [i - 1, j - 1] : (table[i - 1][j] >= table[i][j - 1] ? [i - 1, j] : [i, j - 1]));

  // The table: the first row and column are zeros, and every other entry appears when it is filled.
  const walked = scene.path.slice(0, scene.walked);
  const onPath = (i, j) => walked.some(([row, column]) => row === i && column === j);
  if (scene.grid > 0) {
    for (let i = 0; i <= rowWords.length; i += 1) {
      for (let j = 0; j <= columns; j += 1) {
        const order = (i - 1) * columns + (j - 1);
        const edge = i === 0 || j === 0;
        const there = edge || order < scene.filled;
        const same = !edge && rowWords[i - 1] === columnWords[j - 1];
        const isLast = i === rowWords.length && j === columns;
        ctx.globalAlpha = scene.grid;
        ctx.fillStyle = isLast && scene.last > 0 ? GREEN : (there && onPath(i, j) && same ? TINT : CELL);
        ctx.fillRect(cellX(j), cellY(i), CELL_W - 2, CELL_H - 2);
        ctx.strokeStyle = there && same ? GREEN : (there && onPath(i, j) ? TINT : LINE);
        ctx.strokeRect(cellX(j) + 0.5, cellY(i) + 0.5, CELL_W - 3, CELL_H - 3);
        if (there) {
          let [x, y] = [cellX(j) + CELL_W / 2 - 1, cellY(i) + 15];
          if (!edge && order === scene.filled - 1 && scene.arriving < 1) {      // still on its way from its neighbor
            const [fromI, fromJ] = sourceOf(i, j);
            [x, y] = [lerp(cellX(fromJ) + CELL_W / 2 - 1, x, ease(scene.arriving)), lerp(cellY(fromI) + 15, y, ease(scene.arriving))];
          }
          label(ctx, String(table[i][j]), x, y, (isLast && scene.last > 0) || (onPath(i, j) && same) ? BG : (edge ? DIM : INK), 10.5, 'center');
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  // The entry being filled, through both fills.
  if (scene.grid > 0 && scene.filled > 0 && scene.filled < scene.total) {
    const order = scene.filled - 1;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(cellX(order % columns + 1) - 1, cellY(Math.floor(order / columns) + 1) - 1, CELL_W, CELL_H);
    ctx.lineWidth = 1;
  }
  // The walk back, from entry to entry along its path.
  if (scene.walked > 0 && scene.walked < scene.path.length) {
    const along = Math.max(0, scene.walk - 1);
    const step = Math.min(Math.floor(along), scene.path.length - 2);
    const [[fromI, fromJ], [toI, toJ]] = [scene.path[step], scene.path[step + 1]];
    const p = ease(Math.min(1, along - step));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(lerp(cellX(fromJ), cellX(toJ), p) - 1, lerp(cellY(fromI), cellY(toI), p) - 1, CELL_W, CELL_H);
    ctx.lineWidth = 1;
  }
  // The count in the last entry goes to the panel, where it is the number of words in the same order.
  if (scene.countFly > 0 && scene.countFly < 1) {
    const p = ease(scene.countFly);
    label(ctx, String(table[rowWords.length][columns]), lerp(cellX(columns) + CELL_W / 2 - 1, PANEL_X + 3, p), lerp(cellY(rowWords.length) + 15, COUNT_Y, p), GREEN, 10.5, 'center');
  }

  // The scores of the summary in the table, and then of every summary.
  say(focus.sharedShown, `the ${focus.name} summary:`, PANEL_X, 92, INK);
  say(focus.sharedShown, `${focus.shared} of ${focus.words.length} words shared`, PANEL_X, 110, AMBER);
  say(focus.overlapShown, `word overlap ${two(focus.overlap)}`, PANEL_X, 128, AMBER);
  say(focus.inOrderShown, `${focus.inOrder} words in the same order`, PANEL_X, COUNT_Y, GREEN);
  say(focus.scoreShown, `ROUGE-L ${two(focus.rougeL)}`, PANEL_X, 170, GREEN);
  if (scene.candidates[0].shown > 0) {
    say(scene.candidates[0].shown, 'summary', PANEL_X, 208, DIM);
    say(scene.candidates[0].shown, 'overlap', PANEL_X + 66, 208, AMBER);
    say(scene.candidates[0].shown, 'ROUGE-L', PANEL_X + 128, 208, GREEN);
  }
  scene.candidates.forEach((entry, index) => {
    const y = 228 + index * 18 + RISE * (1 - ease(entry.shown));
    say(entry.shown, entry.name, PANEL_X, y, INK);
    say(entry.shown, two(entry.overlap), PANEL_X + 66, y, AMBER);
    say(entry.shown, two(entry.rougeL), PANEL_X + 128, y, GREEN);
  });

  say(scene.grid, 'same words: the entry up and to the left, plus 1. other words: the larger of the entry above and the one to the left', LEFT, 350, DIM);
  say(scene.limit, `a limit: the swapped summary says something else, and scores ${two(scene.candidates.find((entry) => entry.name === 'swapped').rougeL)} all the same`, LEFT, 374, INK);
  say(scene.named, `practice: the walk back names the words: ${focus.named.join(' ')}`, LEFT, 398, AMBER);

  // The key.
  ctx.strokeStyle = GREEN; ctx.strokeRect(LEFT + 0.5, 448.5, 23, 13);
  label(ctx, 'the two words are the same', LEFT + 32, 459);
  ctx.fillStyle = GREEN; ctx.fillRect(250, 448, 24, 14);
  label(ctx, 'the last entry: the count', 282, 459);
  ctx.fillStyle = TINT; ctx.fillRect(480, 448, 24, 14);
  label(ctx, 'a word taken on the walk back (practice)', 512, 459);
  ctx.globalAlpha = 1;
}
