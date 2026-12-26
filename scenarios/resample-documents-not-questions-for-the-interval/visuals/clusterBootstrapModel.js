// The lesson's animation, without a DOM: the same draw, by_question,
// by_document, and interval as solution.py (and the score_of of the practice
// answer and of the practice file as shipped), run on the same documents
// (python/fixtures/documents.json) with the same seed, recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// Python's random.Random(seed).random() for a whole seed from 0 to 2**32 - 1: the Mersenne Twister, seeded as
// Python seeds it, and two of its 32-bit numbers made into one number from 0 up to, and not including, 1.
export function pythonRandom(seed) {
  const N = 624, M = 397;
  const mt = new Uint32Array(N);
  mt[0] = 19650218;
  for (let i = 1; i < N; i += 1) mt[i] = (Math.imul(1812433253, mt[i - 1] ^ (mt[i - 1] >>> 30)) + i) >>> 0;
  const key = [seed >>> 0];
  let i = 1;
  let j = 0;
  for (let k = Math.max(N, key.length); k > 0; k -= 1) {
    mt[i] = ((mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + key[j] + j) >>> 0;
    i += 1; j += 1;
    if (i >= N) { mt[0] = mt[N - 1]; i = 1; }
    if (j >= key.length) j = 0;
  }
  for (let k = N - 1; k > 0; k -= 1) {
    mt[i] = ((mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i) >>> 0;
    i += 1;
    if (i >= N) { mt[0] = mt[N - 1]; i = 1; }
  }
  mt[0] = 0x80000000;
  let index = N;
  const next32 = () => {
    if (index >= N) {
      for (let k = 0; k < N; k += 1) {
        const y = (mt[k] & 0x80000000) | (mt[(k + 1) % N] & 0x7fffffff);
        mt[k] = mt[(k + M) % N] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      index = 0;
    }
    let y = mt[index];
    index += 1;
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    y ^= y >>> 18;
    return y >>> 0;
  };
  return { random: () => { const high = next32() >>> 5; const low = next32() >>> 6; return (high * 67108864 + low) / 9007199254740992; } };
}

// draw: a whole number from 0 to count - 1, each as likely as any other.
export const draw = (rng, count) => Math.floor(rng.random() * count);

// by_question: what shipped, the accuracy of each resample, in which every question is drawn on its own.
export function byQuestion(documents, rounds, rng) {
  const answers = documents.flatMap(([, results]) => results);
  const scores = [];
  for (let attempt = 0; attempt < rounds; attempt += 1) {
    let right = 0;
    for (let pick = 0; pick < answers.length; pick += 1) right += answers[draw(rng, answers.length)];
    scores.push(right / answers.length);
  }
  return scores;
}

// The score of a resample of documents, from the practice answer: the right answers of all drawn documents over
// all their questions. A document that is drawn twice is in the list twice, and counts twice.
export function scoreOf(drawn) {
  let right = 0;
  let asked = 0;
  for (const results of drawn) { right += results.reduce((sum, result) => sum + result, 0); asked += results.length; }
  return right / asked;
}
// score_of as the practice file ships: the mean of the accuracies of the drawn documents, each counting the same.
export const scoreOfShipped = (drawn) => drawn.reduce((total, results) => total + results.reduce((sum, result) => sum + result, 0) / results.length, 0) / drawn.length;

// by_document: the accuracy of each resample, in which a document is drawn and all of its questions come with it.
export function byDocument(documents, rounds, rng, score = scoreOf) {
  const groups = documents.map(([, results]) => results);
  const scores = [];
  for (let attempt = 0; attempt < rounds; attempt += 1) {
    const drawn = [];
    for (let pick = 0; pick < groups.length; pick += 1) drawn.push(groups[draw(rng, groups.length)]);
    scores.push(score(drawn));
  }
  return scores;
}

// interval: the range that holds the middle 95 in 100 of the scores.
export function interval(scores) {
  const ordered = [...scores].sort((one, other) => one - other);
  return [ordered[Math.floor(0.025 * ordered.length)], ordered.at(Math.floor(0.975 * ordered.length) - 1)];
}

const six = (value) => Math.round(value * 1e6) / 1e6;
// How many resamples came to each count of right answers, from 0 to `asked`.
const histogram = (scores, asked) => { const counts = Array(asked + 1).fill(0); for (const score of scores) counts[Math.round(score * asked)] += 1; return counts; };
const picks = (rng, count, times) => Array.from({ length: times }, () => draw(rng, count));

export function buildTrace(data) {
  const { documents, rounds, seed, practice } = data;
  const asked = documents.reduce((sum, [, results]) => sum + results.length, 0);
  const right = documents.reduce((sum, [, results]) => sum + results.reduce((count, result) => count + result, 0), 0);
  const shipped = byQuestion(documents, rounds, pythonRandom(seed));
  const ruled = byDocument(documents, rounds, pythonRandom(seed));
  const whole = practice.documents.map(([, results]) => results);
  const [low, high] = interval(byDocument(practice.documents, rounds, pythonRandom(seed)));
  const [shippedLow, shippedHigh] = interval(byDocument(practice.documents, rounds, pythonRandom(seed), scoreOfShipped));
  return { documents, right, asked, rounds, seed,
    questionPicks: picks(pythonRandom(seed), asked, asked), questionRight: Math.round(shipped[0] * asked),
    documentPicks: picks(pythonRandom(seed), documents.length, documents.length), documentRight: Math.round(ruled[0] * asked),
    histShipped: histogram(shipped, asked), histRuled: histogram(ruled, asked), shipped: interval(shipped), ruled: interval(ruled), noWrong: ruled.filter((score) => score === 1).length,
    practice: { whole: six(scoreOf(whole)), low: six(low), high: six(high), shippedWhole: six(scoreOfShipped(whole)), shippedLow: six(shippedLow), shippedHigh: six(shippedHigh) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The documents with their
// results, one resample question by question, all resamples that way, one
// resample document by document, all resamples that way, the two results,
// and the practice variation.
const DURATION = { documents: 4.4, question: 4.4, shipped: 4.4, document: 4.6, ruled: 4.4, totals: 4.2, practice: 4.4 };
const percent = (share) => `${(share * 100).toFixed(1)}%`;
const points = (range) => ((range[1] - range[0]) * 100).toFixed(1);
const listOf = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}` : words.join(''));
// How often each place was drawn.
export const timesDrawn = (drawn, count) => { const times = Array(count).fill(0); for (const pick of drawn) times[pick] += 1; return times; };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { documents, asked, practice } = trace;
  const twice = timesDrawn(trace.documentPicks, documents.length).map((times, index) => (times > 1 ? documents[index][0] : null)).filter(Boolean);
  const none = timesDrawn(trace.documentPicks, documents.length).filter((times) => times === 0).length;
  push('documents', `${asked} questions from ${documents.length} documents: ${trace.right} right, ${percent(trace.right / asked)}. The questions of one document mostly come out the same way.`);
  push('question', `As shipped, a resample draws ${asked} questions, each on its own. This one, the first, has ${trace.questionRight} right answers: ${percent(trace.questionRight / asked)}.`);
  push('shipped', `${trace.rounds} such resamples. The middle 95 in 100 of their scores run from ${percent(trace.shipped[0])} to ${percent(trace.shipped[1])}: ${points(trace.shipped)} points wide.`);
  push('document', `By the rule, a resample draws ${documents.length} documents with all their questions. This one draws ${listOf(twice)} twice, and ${none} documents not at all: ${trace.documentRight} right answers, ${percent(trace.documentRight / asked)}.`);
  push('ruled', `${trace.rounds} such resamples. Their scores lie much further apart: from ${percent(trace.ruled[0])} to ${percent(trace.ruled[1])}, ${points(trace.ruled)} points wide.`);
  push('totals', `The same ${asked} answers, two intervals: ${points(trace.shipped)} points wide when the questions are drawn, and ${points(trace.ruled)} when the documents are drawn. The benchmark is a sample of ${documents.length} documents.`);
  push('practice', `Practice variation: documents with different numbers of questions. The score of a resample is its right answers over its questions: ${percent(practice.whole)}, from ${percent(practice.low)} to ${percent(practice.high)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many documents are shown so far, from the top.
    rows: state('documents', 0.4, 3.0) * trace.documents.length,
    // How many of the draws of the first resample by question are marked so far.
    questionDraws: state('question', 0.4, 3.0) * trace.asked,
    // How far the bars of the resamples by question have grown, and their interval.
    shippedBars: state('shipped', 0.4, 2.4),
    shippedRange: state('shipped', 3.0, 0.6),
    // How many of the draws of the first resample by document are marked so far.
    documentDraws: state('document', 0.4, 3.0) * trace.documents.length,
    ruledBars: state('ruled', 0.4, 2.4),
    ruledRange: state('ruled', 3.0, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// The documents stand at the left: a name, a box for each question, and how often the document was drawn.
export const X_NAME = 28, X_CELL = 104, CELL = 16, CELL_STEP = 22, X_TIMES = 222, ROW_TOP = 112, ROW = 26;
// The scores of the resamples stand at the right: bars over a line of accuracy from LOW to 1, as shipped above and
// by the rule below.
export const X_AXIS = 330, AXIS_W = 520, LOW = 0.25, BASE = [208, 336], BAR_MAX = 86, BAR_W = 11;
export const rowY = (index) => ROW_TOP + index * ROW;
export const scoreX = (score) => X_AXIS + ((score - LOW) / (1 - LOW)) * AXIS_W;
export const barHeight = (count, most) => (count / most) * BAR_MAX;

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
  const { trace } = scene;
  const { documents, asked } = trace;
  const measured = trace.right / asked;
  label(ctx, 'an interval around an accuracy: what is drawn again, the questions or the documents?', X_NAME, 30, INK, 13);
  label(ctx, `a box is one question, 1 right and 0 wrong; a bar is how many of ${trace.rounds} resamples came to that accuracy`, X_NAME, 50, DIM);
  label(ctx, `${documents.length} documents, ${documents[0][1].length} questions each`, X_NAME, 84, DIM);

  // Which mode of drawing the left side shows: the first resample by question, and later the first by document.
  const byDocumentMode = scene.documentDraws > 0;
  const questionTimes = timesDrawn(trace.questionPicks.slice(0, Math.floor(scene.questionDraws + 1e-9)), asked);
  const documentTimes = timesDrawn(trace.documentPicks.slice(0, Math.floor(scene.documentDraws + 1e-9)), documents.length);
  let place = 0;
  documents.forEach(([name, results], index) => {
    const appear = clamp01(scene.rows - index);
    if (appear <= 0) { place += results.length; return; }
    const y = rowY(index);
    const drawnHere = byDocumentMode ? documentTimes[index] : 0;
    ctx.globalAlpha = appear;
    label(ctx, name, X_NAME, y, byDocumentMode && drawnHere === 0 ? DIM : INK);
    results.forEach((result, column) => {
      const x = X_CELL + column * CELL_STEP;
      const times = byDocumentMode ? drawnHere : questionTimes[place];
      const marked = times > 0 && (byDocumentMode || scene.questionDraws > 0);
      ctx.strokeStyle = marked ? (byDocumentMode ? GREEN : RED) : TRACK;
      ctx.strokeRect(x + 0.5, y - 12.5, CELL, CELL);
      label(ctx, String(result), x + CELL / 2, y, result === 1 ? INK : DIM, 10.5, 'center');
      // A question that is drawn by itself gets a dot under its box for each time it was drawn.
      if (!byDocumentMode) for (let dot = 0; dot < times; dot += 1) { ctx.fillStyle = RED; ctx.fillRect(x + 1 + dot * 3, y + 6, 2, 2); }
      place += 1;
    });
    // A document that is drawn brings all its questions: how often it was drawn stands behind its row.
    if (byDocumentMode && drawnHere > 0) label(ctx, `x ${drawnHere}`, X_TIMES, y, GREEN);
    ctx.globalAlpha = 1;
  });
  const firstLine = rowY(documents.length) + 2;
  if (byDocumentMode) say(1, `first resample by document: ${trace.documentRight} of ${asked} right`, X_NAME, firstLine, GREEN);
  else say(scene.questionDraws > 0 ? 1 : 0, `first resample by question: ${trace.questionRight} of ${asked} right`, X_NAME, firstLine, RED);

  // The two sets of bars, each with its interval under it, and the measured accuracy as a line through both.
  const most = Math.max(...trace.histShipped, ...trace.histRuled);
  [[trace.histShipped, scene.shippedBars, scene.shippedRange, trace.shipped, RED, 'as shipped: questions drawn one by one'],
    [trace.histRuled, scene.ruledBars, scene.ruledRange, trace.ruled, GREEN, 'by the rule: whole documents drawn']].forEach(([counts, grown, range, ends, color, title], way) => {
    const base = BASE[way];
    label(ctx, title, X_AXIS, base - BAR_MAX - 12, color);
    ctx.fillStyle = TRACK;
    ctx.fillRect(X_AXIS, base, AXIS_W, 1);
    if (grown > 0) {
      ctx.fillStyle = color;
      counts.forEach((count, right) => {
        if (count > 0 && right / asked >= LOW) ctx.fillRect(scoreX(right / asked) - BAR_W / 2, base - barHeight(count, most) * grown, BAR_W, barHeight(count, most) * grown);
      });
    }
    if (range > 0) {
      ctx.globalAlpha = range;
      ctx.fillStyle = color;
      ctx.fillRect(scoreX(ends[0]), base + 6, scoreX(ends[1]) - scoreX(ends[0]), 2);
      ctx.fillRect(scoreX(ends[0]), base + 3, 1, 8);
      ctx.fillRect(scoreX(ends[1]) - 1, base + 3, 1, 8);
      ctx.globalAlpha = 1;
      say(range, `${percent(ends[0])} to ${percent(ends[1])}: ${points(ends)} points`, X_AXIS + AXIS_W, base - BAR_MAX - 12, color, 10.5, 'right');
    }
  });
  ctx.fillStyle = INK;
  ctx.fillRect(scoreX(measured), BASE[0] - BAR_MAX - 4, 1, BASE[1] - BASE[0] + BAR_MAX + 4);
  [0.25, 0.5, 0.75, 1].forEach((score) => label(ctx, `${score * 100}%`, scoreX(score), BASE[1] + 26, score === measured ? INK : DIM, 9.5, 'center'));

  const { practice } = trace;
  say(scene.shippedLine, `as shipped: ${percent(measured)}, from ${percent(trace.shipped[0])} to ${percent(trace.shipped[1])}: every question counted as a piece of evidence of its own`, X_NAME, 386, RED);
  say(scene.ruleLine, `by the rule: ${percent(measured)}, from ${percent(trace.ruled[0])} to ${percent(trace.ruled[1])}: ${documents.length} documents are drawn, and their questions come with them`, X_NAME, 404, GREEN);
  say(scene.practiceLine, `practice: documents of different sizes, scored by right answers over questions: ${percent(practice.whole)}, from ${percent(practice.low)} to ${percent(practice.high)}`, X_NAME, 422, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = RED; ctx.fillRect(x + 2, 447, 2, 2);
  label(ctx, 'a dot: this question was drawn once', x + 14, 451);
  x += 280;
  label(ctx, 'x 2', x, 451, GREEN);
  label(ctx, 'this document was drawn twice', x + 28, 451);
  x += 260;
  ctx.fillStyle = INK; ctx.fillRect(x, 442, 1, 12);
  label(ctx, 'the measured accuracy', x + 10, 451);
  ctx.globalAlpha = 1;
}
