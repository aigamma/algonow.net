// The lesson's animation, without a DOM: the same ranked, top_k_shipped, and
// top_k as solution.py (and the practice answer's top_k_close), run on the
// same questions (python/fixtures/questions.json), recorded as a trace, laid
// out on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift. After each rest the figure replays two further sets of
// questions, and buildTrace refuses any questions it cannot draw truthfully.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// ranked from solution.py: the highest score first, and equal scores in the order of their names.
export const ranked = (scores) => Object.entries(scores).sort((one, other) => (other[1] - one[1]) || (one[0] < other[0] ? -1 : (one[0] > other[0] ? 1 : 0)));

// top_k_shipped from solution.py: the k most similar chunks, however similar they are.
export const topKShipped = (scores, k) => ranked(scores).slice(0, k);

// top_k from solution.py: the most similar chunks at or above the floor, at most k of them.
export function topK(scores, k, floor) {
  const kept = [];
  for (const [chunk, score] of ranked(scores)) {
    if (score < floor || kept.length >= k) break;
    kept.push([chunk, score]);
  }
  return kept;
}

// top_k_close from practice_answer.py: a chunk also has to reach `ratio` times the score of the best chunk.
export function topKClose(scores, k, floor, ratio) {
  const kept = [];
  for (const [chunk, score] of ranked(scores)) {
    if (score < floor || kept.length >= k) break;
    if (kept.length && score < ratio * kept[0][1]) break;
    kept.push([chunk, score]);
  }
  return kept;
}

const names = (hits) => hits.map(([chunk]) => chunk);

// ------------------------------------------------------------------ limits

// The figure draws any questions whose steps it can tell truthfully and whose picture fits: the lesson's own and two
// further ones (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is refused
// here, with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these questions cannot be drawn truthfully: ';
export const FIELDS = ['k', 'floor', 'ratio', 'questions'];
export const QUESTION_FIELDS = ['id', 'text', 'scores'];
export const LEAST_K = 3;           // a question keeps fewer than k chunks, two at least, one of which scores exactly the floor
export const MOST_CHUNKS = 6;       // a panel has rows for 6 bars: a seventh would run from 132 to 145 px into it, over its line as shipped
export const LEAST_QUESTIONS = 3, MOST_QUESTIONS = 4;   // a panel for each, in two rows of two
export const MOST_NAME = 4;         // a name and its score, 9 characters, end at 56.7 px, before the outline of a bar at 59
export const MOST_TITLE = 63;       // the id and the text of a question from the left of its panel: 63 characters end at 866.9 px on the right
export const MOST_LINE = 133;       // a line of 133 characters written from 28 px ends at 865.9 px, within the canvas less its margin, 872
export const PACE = 60;             // characters a second that a caption can be read at
const WORD = /^[A-Za-z][A-Za-z0-9]*$/;
const TEXT = /^[!-~][ -~]*\?$/;

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const shown = (value) => JSON.stringify(value) ?? String(value);
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isWord = (value) => typeof value === 'string' && WORD.test(value);
// A number the captions write exactly: the number its text with that many decimals stands for. Python writes the
// same text, and -0 is left out, as Python writes it -0.00.
const written = (value, decimals) => Number(value.toFixed(decimals)) === value && !Object.is(value, -0);

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${FIELDS.slice(0, -1).join(', ')} and ${FIELDS.at(-1)}`);
  const { k, floor, ratio, questions } = data;
  if (!(Number.isInteger(k) && k >= LEAST_K && k <= MOST_CHUNKS)) {
    cannotDraw(`k is ${shown(k)}: a whole number from ${LEAST_K} to ${MOST_CHUNKS}, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for ${MOST_CHUNKS} bars`);
  }
  if (!(isNumber(floor) && floor > 0 && floor <= 1 && written(floor, 2))) {
    cannotDraw(`the floor is ${shown(floor)}: a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor`);
  }
  if (!(isNumber(ratio) && ratio > 0 && ratio <= 1 && written(ratio, 1))) {
    cannotDraw(`the ratio is ${shown(ratio)}: a number above 0 and at most 1 with one decimal, as a line moves from the best score down to that share of it, and the share is written with one decimal`);
  }
  if (!(Array.isArray(questions) && questions.length >= LEAST_QUESTIONS && questions.length <= MOST_QUESTIONS)) {
    cannotDraw(`the questions are ${Array.isArray(questions) ? `${questions.length} questions` : shown(questions)}: a list of ${LEAST_QUESTIONS} or ${MOST_QUESTIONS}, as each has a panel, in two rows of two, and the steps tell of one that no chunk is about, one that keeps fewer than k chunks and one that keeps k`);
  }
  questions.forEach((question, index) => {
    if (!keyed(question, QUESTION_FIELDS)) cannotDraw(`question ${index + 1} is ${shown(question)}: exactly ${QUESTION_FIELDS.slice(0, -1).join(', ')} and ${QUESTION_FIELDS.at(-1)}`);
    const { id, text, scores } = question;
    if (!isWord(id)) cannotDraw(`question ${index + 1} has the id ${shown(id)}: letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count`);
    if (questions.slice(0, index).some((other) => other.id === id)) cannotDraw(`the id ${id} is given twice: once, as the captions name each question by its id`);
    if (!(typeof text === 'string' && TEXT.test(text) && id.length + 2 + text.length <= MOST_TITLE)) {
      cannotDraw(`the text of ${id} is ${shown(text)}: printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most ${MOST_TITLE} characters, as both are written across the top of its panel`);
    }
    if (!isRecord(scores)) cannotDraw(`the scores of ${id} are ${shown(scores)}: the score of each chunk, by its name`);
    for (const name of Object.keys(scores)) {
      if (!(isWord(name) && name.length <= MOST_NAME)) {
        cannotDraw(`the scores of ${id} name the chunk ${shown(name)}: 1 to ${MOST_NAME} letters and digits that begin with a letter, as the name and the score are written in the ${BAR_X - 3} px before the outline of the bar, and the captions name chunks, where a name that begins with a digit would read as a count`);
      }
    }
    for (const [name, score] of Object.entries(scores)) {
      if (!(isNumber(score) && score >= 0 && score <= 1 && written(score, 2))) {
        cannotDraw(`${id} gives ${name} the score ${shown(score)}: a number from 0 to 1 with at most two decimals, as its bar is drawn ${UNIT} px long for a score of 1 and the score is written with two decimals`);
      }
    }
  });
  const counts = questions.map((question) => Object.keys(question.scores).length);
  if (!(counts.every((count) => count === counts[0]) && counts[0] >= k && counts[0] <= MOST_CHUNKS)) {
    cannotDraw(`the questions have ${and(counts.map(String))} chunks: each the same number, from k, ${k}, to ${MOST_CHUNKS}, as the first step gives one number of chunks for every question, every question hands k of them over as shipped, and a panel has rows for ${MOST_CHUNKS} bars`);
  }
}

// The steps tell of one question that no chunk is about, of questions that keep fewer than k chunks, the first of them
// to keep a chunk at exactly the floor among them, of a question that keeps k, and of the chunks the practice cuts.
function refuseTrace(trace) {
  const { questions, k, floor, toPerson } = trace;
  if (toPerson.length !== 1) {
    cannotDraw(`${toPerson.length ? `${and(toPerson)} have no chunk at the floor` : 'every question has a chunk at the floor or above it'}: exactly one question has none, as a step tells of the question that no chunk is about, and says that it goes to a person`);
  }
  const answered = questions.filter((question) => question.kept.length > 0);
  const atFloor = answered.find((question) => question.ranked.some(([chunk, score]) => score === floor && question.kept.includes(chunk)));
  const exactly = atFloor ? atFloor.ranked.filter(([chunk, score]) => score === floor && atFloor.kept.includes(chunk)).length : 0;
  if (!(atFloor && atFloor.kept.length >= 2 && atFloor.kept.length < k && exactly === 1)) {
    cannotDraw(`${atFloor ? `${atFloor.id}, the first question that keeps a chunk at exactly the floor, keeps ${plural(atFloor.kept.length, 'chunk')}, ${exactly} of them at the floor` : `no question keeps a chunk at exactly the floor, ${floor}`}: two chunks or more and fewer than k, ${k}, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor`);
  }
  if (!answered.some((question) => question.kept.length === k)) cannotDraw(`no question keeps k chunks, ${k}: one at least, as the totals say that a question still gets k and the floor cuts nothing there`);
  const cut = questions.filter((question) => question.close.length < question.kept.length);
  if (!cut.length) cannotDraw('the practice variation cuts no chunk: one at least, as its step names the questions it cuts and what they keep');
  const line = practiceLine(trace.ratio, cut);
  if (line.length > MOST_LINE) {
    cannotDraw(`the line of the practice has ${line.length} characters: at most ${MOST_LINE}, as it is written from ${LEFT} px and would end at ${(LEFT + line.length * 6.3).toFixed(1)} px, past ${W - LEFT}`);
  }
}

function refusePace(timeline) {
  const fast = timeline.beats.find((beat) => beat.caption.length / beat.duration > PACE);
  if (fast) cannotDraw(`the caption of the step ${fast.kind} is read at ${(fast.caption.length / fast.duration).toFixed(1)} characters a second: at most ${PACE}`);
}

// The line of the practice under the panels, as drawScene writes it.
const practiceLine = (ratio, cut) => `practice: within ${ratio} of the best score, ${cut.map((panel) => `${panel.id} keeps ${panel.close.join(' ')}`).join(', ')}`;

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refuseTrace(trace);
  refusePace(buildTimeline(trace));
  return trace;
}

function traceOf(data) {
  const { k, floor, ratio } = data;
  const questions = data.questions.map((question) => ({ id: question.id, text: question.text,
    ranked: ranked(question.scores).map(([chunk, score]) => [chunk, score.toFixed(2)]),
    shipped: names(topKShipped(question.scores, k)), kept: names(topK(question.scores, k, floor)),
    close: names(topKClose(question.scores, k, floor, ratio)) }));
  const count = (key) => questions.reduce((sum, question) => sum + question[key].length, 0);
  return { k, floor: floor.toFixed(2), ratio: ratio.toFixed(1), questions,
    handed: { shipped: count('shipped'), floor: count('kept') },
    below: data.questions.reduce((sum, question) => sum + topKShipped(question.scores, k).filter(([, score]) => score < floor).length, 0),
    toPerson: questions.filter((question) => question.kept.length === 0).map((question) => question.id) };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The questions and their
// chunks, what shipped, the question that no chunk is about, the floor, the
// chunks that reach it, the question that gets none, the totals, and the
// practice variation.
const DURATION = { intro: 4.2, shipped: 4.4, uncovered: 4.4, floor: 4.2, kept: 4.4, none: 4.2, totals: 4.2, practice: 4.4 };

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { questions, k, floor, ratio, handed, below, toPerson } = trace;
  const none = questions.find((question) => question.id === toPerson[0]);
  const answered = questions.filter((question) => question.kept.length > 0);
  const short = answered.filter((question) => question.kept.length < k);
  const full = answered.find((question) => question.kept.length === k);
  const atFloor = answered.find((question) => question.ranked.some(([chunk, score]) => score === floor && question.kept.includes(chunk)));
  const cut = questions.filter((question) => question.close.length < question.kept.length);
  push('intro', `${questions.length} questions, and for each the similarity of ${questions[0].ranked.length} chunks, the most similar first.`);
  push('shipped', `As shipped, the ${k} most similar chunks go to the model, however similar they are.`);
  push('uncovered', `${none.id} asks: ${none.text} No chunk is about that. The best one scores ${none.ranked[0][1]}, and it is handed over all the same, with ${k - 1} more.`);
  push('floor', `A floor of ${floor}: a chunk below it is not context. ${below} of the ${handed.shipped} chunks that were handed over are below it.`);
  push('kept', `With the floor, ${and(short.map((question) => `${question.id} keeps ${plural(question.kept.length, 'chunk')}`))}. In ${atFloor.id} one of them scores exactly ${floor}, and that is enough.`);
  push('none', `${none.id} has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person.`);
  push('totals', `${handed.shipped} chunks went to the model as shipped, and ${handed.floor} go with the floor. ${full.id} still gets ${k}: the floor cuts nothing there.`);
  push('practice', `Practice variation: a chunk also has to reach ${ratio} of the best score. Then ${and(cut.map((question) => `${question.id} keeps ${and(question.close)}`))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: for every question its chunks as
// bars, and which of them are marked as shipped, as below the floor, as
// kept, and as cut in the practice variation, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const floor = Number(trace.floor);
  let answeredSoFar = 0;
  const panels = trace.questions.map((question, place) => {
    const answered = question.kept.length > 0;
    const order = answered ? answeredSoFar : -1;
    if (answered) answeredSoFar += 1;
    const picked = state('shipped', 0.5 + place * 0.6, 0.4);
    const reach = (rank) => state('shipped', 0.5 + place * 0.6 + rank * 0.15, 0.4);   // the k most similar, one after another
    const keeping = answered ? state('kept', 0.5 + order * 1.0, 0.4) : 0;
    const bars = question.ranked.map(([chunk, score], rank) => {
      const shipped = question.shipped.includes(chunk);
      const low = shipped && Number(score) < floor;
      return { chunk, score, value: Number(score),
        shown: state('intro', 0.4 + place * 0.5 + rank * 0.08, 0.25),
        grown: state('intro', 0.4 + place * 0.5 + rank * 0.08, 0.5),         // the bar grows to its score
        pick: shipped ? reach(rank) : 0,
        bad: low ? (answered ? state('floor', 1.4, 0.4) : state('uncovered', 0.6 + rank * 0.3, 0.3)) : 0,
        keep: question.kept.includes(chunk) ? keeping : 0,
        far: question.kept.includes(chunk) && !question.close.includes(chunk) ? state('practice', 1.0, 0.5) : 0 };
    });
    return { id: question.id, text: question.text, shipped: question.shipped, kept: question.kept, close: question.close, bars,
      titled: state('intro', 0.2 + place * 0.5, 0.3), shippedLine: picked, keptLine: answered ? keeping : state('none', 0.6, 0.5) };
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, panels, k: trace.k, floor: trace.floor, ratio: trace.ratio, handed: trace.handed, below: trace.below, toPerson: trace.toPerson,
    floorLine: state('floor', 0.4, 0.5),
    floorSlide: state('floor', 0.4, 0.8),        // the floor is raised from a score of 0 to its place
    ratioLine: state('practice', 0.3, 0.7),      // practice: a line from the best score down to that score times the ratio
    belowLine: state('floor', 2.2, 0.4),
    totals: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 1.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAR = '#2a3550';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', FAR = '#d98ec2';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const PANEL_X = [28, 470], PANEL_Y = [52, 220], BAR_X = 62, UNIT = 300, ROW = 18, BAR_H = 13;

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
  const floor = Number(scene.floor);
  label(ctx, 'the most similar chunks, and the chunks that are similar enough', LEFT, 30, INK, 13);

  scene.panels.forEach((panel, place) => {
    const x = PANEL_X[place % 2];
    const y = PANEL_Y[Math.floor(place / 2)];
    say(panel.titled, `${panel.id}  ${panel.text}`, x, y + 12, INK);
    panel.bars.forEach((bar, rank) => {
      if (bar.shown <= 0) return;
      const top = y + 24 + rank * ROW;
      const width = Math.max(2, bar.value * UNIT);
      say(bar.shown, `${bar.chunk} ${bar.score}`, x, top + 11, DIM);
      ctx.globalAlpha = bar.shown;
      ctx.fillStyle = BAR;
      ctx.fillRect(x + BAR_X, top, Math.max(2, bar.value * UNIT * ease(bar.grown)), BAR_H);
      // What became of the chunk, spreading along the bar: below the floor in red, kept in green.
      if (bar.bad > 0) { ctx.globalAlpha = Math.min(1, 2 * bar.bad); ctx.fillStyle = RED; ctx.fillRect(x + BAR_X, top, width * ease(bar.bad), BAR_H); }
      if (bar.keep > 0) { ctx.globalAlpha = Math.min(1, 2 * bar.keep); ctx.fillStyle = GREEN; ctx.fillRect(x + BAR_X, top, width * ease(bar.keep), BAR_H); }
      if (bar.pick > 0) {                      // drawn along the bar from its start
        ctx.globalAlpha = Math.min(1, 2 * bar.pick);
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + BAR_X - 3, top - 2, (width + 6) * ease(bar.pick), BAR_H + 4);
        ctx.lineWidth = 1;
      }
      if (bar.far > 0) {                       // grows out of the middle of the bar's height
        const tall = BAR_H * ease(bar.far);
        ctx.globalAlpha = bar.far;
        ctx.fillStyle = FAR;
        ctx.fillRect(x + BAR_X + width + 8, top + (BAR_H - tall) / 2, 3, tall);
      }
      ctx.globalAlpha = 1;
    });
    if (scene.floorLine > 0) {
      ctx.globalAlpha = scene.floorLine;
      ctx.fillStyle = INK;
      for (let dash = y + 20; dash < y + 24 + panel.bars.length * ROW; dash += 6) ctx.fillRect(x + BAR_X + floor * UNIT * ease(scene.floorSlide), dash, 1, 3);
      ctx.globalAlpha = 1;
    }
    if (scene.ratioLine > 0 && panel.kept.length) {   // practice: the score a chunk needs, the ratio times the best one
      const best = panel.bars[0].value;
      const lineX = x + BAR_X + UNIT * best * lerp(1, Number(scene.ratio), ease(scene.ratioLine));
      ctx.globalAlpha = Math.min(1, 4 * scene.ratioLine);
      ctx.strokeStyle = FAR;
      ctx.beginPath(); ctx.moveTo(lineX + 0.5, y + 20); ctx.lineTo(lineX + 0.5, y + 24 + panel.bars.length * ROW); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    say(panel.shippedLine, `as shipped: ${panel.shipped.join(' ')}`, x, y + 144, AMBER);
    say(panel.keptLine, panel.kept.length ? `with a floor: ${panel.kept.join(' ')}` : 'with a floor: no chunk, and the question goes to a person', x, y + 158, GREEN);
  });

  say(scene.belowLine, `as shipped, ${scene.below} of the ${scene.handed.shipped} chunks that went to the model are below the floor of ${scene.floor}`, LEFT, 400, RED);
  say(scene.totals, `with the floor, ${scene.handed.floor} chunks go to the model, and ${scene.toPerson.join(' ')} goes to a person`, LEFT, 416, GREEN);
  const cut = scene.panels.filter((panel) => panel.close.length < panel.kept.length);
  say(scene.practiceLine, practiceLine(scene.ratio, cut), LEFT, 432, AMBER);

  // The key.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2; ctx.strokeRect(LEFT + 1, 451, 26, 12); ctx.lineWidth = 1;
  label(ctx, 'handed over as shipped', LEFT + 36, 461);
  ctx.fillStyle = RED; ctx.fillRect(210, 450, 28, 14);
  label(ctx, 'below the floor', 246, 461);
  ctx.fillStyle = GREEN; ctx.fillRect(368, 450, 28, 14);
  label(ctx, 'kept with the floor', 404, 461);
  ctx.fillStyle = INK; for (let dash = 449; dash < 466; dash += 6) ctx.fillRect(552, dash, 1, 3);
  label(ctx, `the floor, ${scene.floor}`, 562, 461);
  ctx.fillStyle = FAR; ctx.fillRect(672, 450, 3, 14);
  label(ctx, 'far from the best (practice)', 684, 461);
  ctx.globalAlpha = 1;
}
