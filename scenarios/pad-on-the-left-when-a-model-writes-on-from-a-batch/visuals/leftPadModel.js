// The lesson's animation, without a DOM: the same next_token, pad,
// generate, alone, and same as solution.py (and both versions of fit of the
// practice variation), run on the same prompts with the same table for a
// model (python/fixtures/batch.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.
import { ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// next_token: the stand-in for the model. The word that follows the last token of a row, and the end token after
// a token that the table does not have.
export const nextToken = (data) => (row) => (Object.prototype.hasOwnProperty.call(data.next, row[row.length - 1]) ? data.next[row[row.length - 1]] : data.end);
// pad: the rows of a batch at the width of the longest, with the pads on the left or on the right.
export function pad(data, rows, side) {
  const width = rows.reduce((most, row) => Math.max(most, row.length), 0);
  return rows.map((row) => { const pads = Array(width - row.length).fill(data.pad); return side === 'left' ? pads.concat(row) : row.concat(pads); });
}
// generate: tokens are added to the right end of every row until the model ends the answer or the limit is reached.
export function generate(data, model, rows, limit) {
  return rows.map((row) => {
    const grown = row.slice(), answer = [];
    for (let step = 0; step < limit; step += 1) {
      const token = model(grown);
      if (token === data.end) break;
      grown.push(token);
      answer.push(token);
    }
    return answer;
  });
}
// alone: what each prompt gets by itself, with no pad at all.
export const alone = (data, model, prompts, limit) => prompts.map((prompt) => generate(data, model, [prompt], limit)[0]);
// same: how many answers are what was wanted, place by place.
export const same = (answers, wanted) => answers.filter((answer, place) => answer.join('\n') === wanted[place].join('\n') && answer.length === wanted[place].length).length;
// fit of the practice variation: as the file ships a long prompt keeps its first tokens, and in the answer its last.
export const fit = (row, width, how) => (how === 'shipped' ? row.slice(0, width) : row.slice(-width));

export function buildTrace(data) {
  const model = nextToken(data);
  const wanted = alone(data, model, data.prompts, data.limit);
  const told = (side) => { const rows = pad(data, data.prompts, side); const answers = generate(data, model, rows, data.limit); return { rows, answers, same: same(answers, wanted) }; };
  const practice = (how) => {
    const full = alone(data, model, data.practice.prompts, data.limit);
    const rows = pad(data, data.practice.prompts.map((prompt) => fit(prompt, data.practice.width, how)), 'left');
    const answers = generate(data, model, rows, data.limit);
    return { rows, answers, same: same(answers, full) };
  };
  return { prompts: data.prompts, width: pad(data, data.prompts, 'left').reduce((most, row) => Math.max(most, row.length), 0), alone: wanted, right: told('right'), left: told('left'),
    practice: { shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. What each prompt gets alone, the batch with the pads on the right,
// what the model writes for it, the batch with the pads on the left, what the model writes then, the two counts,
// and the practice variation.
const DURATION = { start: 4.2, batch: 4.2, shipped: 4.4, rule: 4.2, write: 4.4, result: 4.2, practice: 4.4 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// What was written, as words; an empty answer is the word nothing.
export const words = (answer) => answer.join(' ') || 'nothing';
// The rows of a batch that end with a pad.
export const padded = (data, rows) => rows.filter((row) => row.length > 0 && row[row.length - 1] === data.pad).length;

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { prompts, right, left, practice } = trace;
  const count = prompts.length;
  const ends = padded(data, right.rows);
  push('start', count
    ? `Orbit scores its model by what it writes on from a prompt. Asked alone, ${count === 1 ? 'the prompt is' : `the ${count} prompts are`} continued like this: ${prompts.map((prompt, place) => `${prompt.join(' ')}, ${words(trace.alone[place])}`).join('; ')}.`
    : 'Orbit scores its model by what it writes on from a prompt. Here there is no prompt.');
  push('batch', `To ask in one batch, the shorter prompts are padded to the width of the longest, ${several(trace.width, 'token', 'tokens')}. As shipped, the pads go on the right, as they do in training.`);
  push('shipped', ends
    ? `The model writes on from the right end of a row. There ${ends} of the ${several(count, 'row', 'rows')} ${ends === 1 ? 'has' : 'have'} a pad, which the model never saw in that place: ${right.same} of ${count} ${right.same === 1 ? 'gets' : 'get'} what the prompt gets alone.`
    : `The model writes on from the right end of a row. Here no row needs a pad, so every prompt gets what it gets alone.`);
  push('rule', 'With the rule the pads go on the left. Now every row ends with the last token of its prompt.');
  // With the pads on the left a row ends as its prompt ends, so the stand-in writes for it what it writes for the prompt alone.
  push('write', 'The model adds one token to every row at a time, and every prompt gets what it gets alone.');
  push('result', `The same as alone: ${right.same} of ${count} with the pads on the right, and ${left.same} of ${count} with the pads on the left. Nothing about the model changed.`);
  push('practice', `Practice variation: a prompt that is too long is cut for the same reason at its start. Cut at its end, ${practice.shipped.same} of ${several(practice.shipped.rows.length, 'prompt gets', 'prompts get')} the answer of the whole prompt; cut at its start, ${practice.answer.same}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops into its place, and how far a ring closes in, the shared values of every lesson
// figure; and in seconds how long a part takes to come into its place, and the tokens of a row to slide.
export { DROP, CLOSE_IN } from '../../../src/viz/lessonMotion.js';
export const COME = 0.4, SLIDE = 0.5;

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
  const rows = Math.min(trace.prompts.length, GRID.rows);
  const longest = trace.left.answers.slice(0, rows).reduce((most, answer) => Math.max(most, answer.length), 0);
  // The motion, all of it on the way to the picture that the fields below describe. A part comes at its turn: the k-th
  // of `length` parts comes `span` seconds times k / length after the first, and takes COME seconds (or `duration`).
  // A cell drops into its place: a row of the batch with its tokens first and then its pads, and with the rule the
  // tokens come in where they stood as shipped and slide to the right end, after which the pads drop into the places
  // that they left; the bar of a half grows down once its rows are in; a line of text rises in; a red ring closes on
  // the pad at the right end of a row as shipped as its answer comes, and a green ring on the last token of every row
  // with the rule.
  const each = (kind, from, span, length, duration = COME) => Array.from({ length }, (_, k) => state(kind, from + span * k / length, duration));
  const last = 0.4 + 1.8 * Math.max(rows - 1, 0) / Math.max(rows, 1);
  const [rings, ringOn] = ringsFor(beat.kind, local);
  if (trace.width <= GRID.most) {
    trace.right.rows.slice(0, rows).forEach((row, at) => row[row.length - 1] === data.pad && ringOn({ half: HALF.shipped, at }, RED, 'shipped', 0.6 + 1.8 * at / rows));
    trace.left.rows.slice(0, rows).forEach((row, at) => ringOn({ half: HALF.rule, at }, GREEN, 'rule', 2.4 + 0.3 * at));
  }
  const motion = { rings, alone: each('start', 0.4, 1.8, rows), right: each('batch', 0.4, 1.8, rows), rightPads: each('batch', 0.6, 1.8, rows),
    answers: each('shipped', 0.5, 1.8, rows), left: each('rule', 0.4, 1.8, rows), slide: each('rule', 0.8, 1.8, rows, SLIDE), leftPads: each('rule', 1.3, 1.8, rows),
    steps: each('write', 0.4, 2.8, longest), bars: [state('batch', last, COME), state('rule', last, COME)] };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data, motion,
    // What each prompt gets alone, line by line.
    alone: Math.ceil(state('start', 0.4, 1.8) * rows),
    // The rows of the batch with the pads on the right, one after another.
    rightRows: Math.ceil(state('batch', 0.4, 1.8) * rows),
    // What is written for them, row by row.
    rightAnswers: Math.ceil(state('shipped', 0.5, 1.8) * rows),
    shippedLine: state('shipped', 2.8, 0.5),
    // The rows of the batch with the pads on the left.
    leftRows: Math.ceil(state('rule', 0.4, 1.8) * rows),
    // The writing has begun, and the tokens that are written so far, one for every row at a time.
    writing: state('write', 0.4, 2.8),
    steps: Math.ceil(state('write', 0.4, 2.8) * longest),
    ruleLine: state('result', 0.5, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', READ = '#1b2334';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two halves with the same batch: the pads on the right, as shipped, in the left half, and the pads on the left,
// with the rule, in the right half. A row is a line of cells, one for each token: the tokens of the prompt, the
// pads, and after them the tokens that the model writes. A bar stands where the model writes on. Under the halves
// stands what each prompt gets alone.
export const X_NOTE = 28;
export const HALF = { shipped: 42, rule: 482, head: 76 };
export const GRID = { top: 110, pitch: 30, rows: 4, wide: 54, step: 58, high: 20, up: 14, most: 7 };
export const ALONE = { head: 248, top: 268, pitch: 18 };
export const xOfCell = (half, place) => half + place * GRID.step;
export const yOfRow = (place) => GRID.top + place * GRID.pitch;

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  const m = scene.motion;
  // A text that fades in, and in motion rises into its place as it does.
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace, data } = scene;
  const { prompts, right, left, practice } = trace;
  const count = prompts.length;
  const shown = Math.min(count, GRID.rows);
  label_(ctx, `${several(count, 'prompt', 'prompts')} in one batch; the same as alone: ${right.same} with pads on the right, ${left.same} with pads on the left`, X_NOTE, 30, INK, 13);
  label_(ctx, `a cell for each token of a row: the prompt, the pads, and then what the model writes${count > GRID.rows ? ` (${GRID.rows} of ${count} rows)` : ''}`, X_NOTE, 50, DIM);

  // One cell of a row: a pad is dark, a token of the prompt gray, and a token that was written has the color of its half.
  // In motion it drops into its place as it fades in, `shift` px to the left of it while its row slides; at rest
  // `come` is 1, and it stands in its place.
  const cell = (half, row, place, token, color, come = 1, shift = 0) => {
    if (place >= GRID.most || come <= 0) return;
    const isPad = token === data.pad, x = xOfCell(half, place) - shift, y = yOfRow(row) - away(come);
    ctx.globalAlpha = come;
    bar(x, y - GRID.up, GRID.wide, GRID.high, color || (isPad ? READ : TRACK));
    label_(ctx, token, x + GRID.wide / 2, y, color ? BG : (isPad ? DIM : INK), 10.5, 'center');
    ctx.globalAlpha = 1;
  };
  // One half: the rows of the batch that have come in, the bar where the model writes on, and what was written. In
  // motion `rowsOf`, `padsOf` and `slideOf` say how far the tokens and the pads of a row have come and how far its
  // tokens have slid, `writtenOf` how far a written token has come, and `grown` how far the bar has grown.
  const half = (x, told, rows, written, color, title, rowsOf, padsOf, slideOf, writtenOf, grown) => {
    if (rows <= 0) return;
    label_(ctx, title, x, HALF.head, INK);
    told.rows.slice(0, rows).forEach((row, at) => {
      const pads = row.filter((token) => token === data.pad).length;
      row.forEach((token, place) => (token === data.pad ? cell(x, at, place, token, null, got(padsOf, at))
        : cell(x, at, place, token, null, got(rowsOf, at), m && slideOf ? pads * GRID.step * (1 - ease(slideOf[at])) : 0)));
    });
    if (rows >= shown && trace.width < GRID.most) bar(xOfCell(x, trace.width) - 3, yOfRow(0) - GRID.up - 4, 2, ((shown - 1) * GRID.pitch + GRID.high + 8) * (m ? ease(grown) : 1), INK);
    told.answers.slice(0, shown).forEach((answer, at) => {
      const upTo = written(at);
      if (upTo < 0) return;
      answer.slice(0, upTo).forEach((token, place) => cell(x, at, trace.width + place, token, color, m ? writtenOf(at, place) : 1));
      if (answer.length === 0 && trace.width < GRID.most) say(m ? writtenOf(at, 0) : 1, 'nothing', xOfCell(x, trace.width) + 4, yOfRow(at), color);
      if (trace.width + answer.length > GRID.most && upTo >= answer.length) label_(ctx, `+${trace.width + answer.length - GRID.most}`, xOfCell(x, GRID.most - 1), yOfRow(at) + 14, DIM, 9);
    });
  };
  // As shipped the answers come row by row, each whole; with the rule one token for every row at a time.
  half(HALF.shipped, right, scene.rightRows, (at) => (at < scene.rightAnswers ? GRID.most : -1), RED, 'as shipped: the pads on the right',
    m?.right, m?.rightPads, null, (at) => got(m.answers, at), m?.bars[0]);
  half(HALF.rule, left, scene.leftRows, () => (scene.writing > 0 ? scene.steps : -1), GREEN, 'with the rule: the pads on the left',
    m?.left, m?.leftPads, m?.slide, (at, place) => got(m.steps, place), m?.bars[1]);

  // What each prompt gets alone.
  if (scene.alone > 0) label_(ctx, 'asked alone, with no pad:', X_NOTE, ALONE.head, DIM);
  prompts.slice(0, scene.alone).forEach((prompt, at) => {
    const come = m ? got(m.alone, at) : 1;
    say(come, prompt.join(' '), X_NOTE + 14, ALONE.top + at * ALONE.pitch, INK);
    say(come, `gives ${words(trace.alone[at])}`, X_NOTE + 14 + 200, ALONE.top + at * ALONE.pitch, DIM);
  });

  // The practice variation.
  say(scene.practice, 'practice: a prompt that is too long is cut at its start, so that its last tokens are kept', X_NOTE, 364, AMBER);

  say(scene.shippedLine, `as shipped, pads on the right: ${right.same} of ${several(count, 'prompt gets', 'prompts get')} what the prompt gets alone`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule, pads on the left: ${left.same} of ${count}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: cut at its start, ${practice.answer.same} of ${several(practice.answer.rows.length, 'prompt gets', 'prompts get')} the answer of the whole prompt; cut at its end, ${practice.shipped.same}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 16, 10, READ);
  label_(ctx, 'a pad', 52, 451);
  bar(120, 442, 16, 10, RED);
  label_(ctx, 'written as shipped', 143, 451);
  bar(300, 442, 16, 10, GREEN);
  label_(ctx, 'written with the rule', 323, 451);
  bar(500, 441, 2, 12, INK);
  label_(ctx, 'the model writes on from here', 510, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, last, over everything: each closes in on the last cell of a row and fades once it has made its point.
  drawRings(ctx, m ? m.rings : [], (ring) => [xOfCell(ring.half, trace.width - 1), yOfRow(ring.at) - GRID.up, GRID.wide, GRID.high]);
}
