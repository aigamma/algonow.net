// The lesson's animation, without a DOM: the same contains, number_of,
// last_number, and by_last_number as solution.py (and the by_last_number of
// the practice answer, with its tolerance), run on the same cases
// (python/fixtures/cases.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// contains: what shipped, right when the gold answer is somewhere in the reply.
export const contains = (gold, reply) => reply.includes(gold);

// The signs that are taken off before and after a number, as number_of does.
const BEFORE = /^[($]+/;
const AFTER = /[.,;:!?)%]+$/;
// What Python's float reads and what ends on a digit: digits with an optional point and an optional exponent,
// with single underscores between digits. The words nan and inf end on a letter, so they are left out.
const DIGITS = '[0-9]+(?:_[0-9]+)*';
const FLOAT = new RegExp(`^[+-]?(?:${DIGITS}\\.(?:${DIGITS})?|\\.${DIGITS}|${DIGITS})(?:[eE][+-]?${DIGITS})?$`);

// number_of: a word as a number, or null when it is not one.
export function numberOf(word) {
  const cleaned = word.replace(BEFORE, '').replace(AFTER, '').replaceAll(',', '');
  if (!FLOAT.test(cleaned) || !/[0-9]$/.test(cleaned)) return null;
  return Number(cleaned.replaceAll('_', ''));
}

// The words of a reply with the place of each in the text, split at white space as Python's split does.
export const wordsOf = (reply) => [...reply.matchAll(/\S+/g)].map((match) => ({ text: match[0], at: match.index }));

// last_number: the last number in a reply, or null when it has none.
export function lastNumber(reply) {
  const words = wordsOf(reply);
  for (let index = words.length - 1; index >= 0; index -= 1) {
    const number = numberOf(words[index].text);
    if (number !== null) return number;
  }
  return null;
}

// by_last_number: right when the last number of the reply is the gold answer.
export function byLastNumber(gold, reply) {
  const number = lastNumber(reply);
  return number !== null && Math.abs(number - Number(gold)) < 1e-9;
}

// by_last_number, from the practice answer: right when the last number is within `tolerance` of the gold answer,
// as a share of the larger of the two, the way math.isclose counts it.
export function byLastNumberClose(gold, reply, tolerance) {
  const number = lastNumber(reply);
  return number !== null && Math.abs(number - Number(gold)) <= tolerance * Math.max(Math.abs(number), Math.abs(Number(gold)));
}

export function buildTrace(data) {
  const rows = data.cases.map(([gold, reply, right]) => {
    const words = wordsOf(reply);
    let place = null;
    for (let index = words.length - 1; index >= 0 && place === null; index -= 1) if (numberOf(words[index].text) !== null) place = index;
    return { gold, reply, right, shipped: contains(gold, reply), ruled: byLastNumber(gold, reply), found: reply.indexOf(gold), last: lastNumber(reply), lastWord: place };
  });
  const agree = (grade) => data.practice.filter(([gold, reply, right]) => grade(gold, reply) === right).length;
  return { rows, cases: rows.length, shipped: rows.filter((row) => row.shipped === row.right).length, ruled: rows.filter((row) => row.ruled === row.right).length,
    practice: { cases: data.practice.length, agree: agree((gold, reply) => byLastNumberClose(gold, reply, data.tolerance)), shipped: agree(byLastNumber), tolerance: data.tolerance } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The replies, where the gold
// answer is found as a text, the grades that this gets wrong, the last number
// of each reply, the grade that the rule gets wrong, the two results, and the
// practice variation.
const DURATION = { cases: 4.4, found: 4.4, wrongs: 4.6, last: 4.6, misses: 4.2, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const count = trace.cases;
  const found = trace.rows.filter((row) => row.found >= 0).length;
  const missed = trace.rows.filter((row) => row.ruled !== row.right);
  const { practice } = trace;
  push('cases', `${count} replies of an assistant to questions whose answer is a number, each with the gold answer and with the grade that a person gave.`);
  push('found', `As shipped, a reply is right when the gold answer is somewhere in its text. The red line shows where it is found: in ${found} of the ${count} replies.`);
  push('wrongs', `Of those ${count} grades, ${count - trace.shipped} are not the ones of the person: the gold answer is found as a step on the way, or as a part of another number, and a right number that is written another way is not found.`);
  push('last', 'By the rule, the answer of a reply is its last number, read as a number: the green frame. It is compared with the gold answer as a number, so 1,200 is 1200.');
  push('misses', `${missed.length} grade of the rule is not the one of the person: the reply for the gold answer ${missed[0].gold} goes on after its answer, and the rule takes its last number, ${missed[0].last}.`);
  push('totals', `The same replies, two graders: ${trace.shipped} of ${count} grades are those of the person as shipped, and ${trace.ruled} of ${count} by the last number.`);
  push('practice', `Practice variation: replies round. With a reply within one in a hundred of the gold answer counted as right, ${practice.agree} of ${practice.cases} grades are those of the person, and not ${practice.shipped}.`);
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
    // How many replies are shown so far, and how many have their grade from each grader.
    rows: state('cases', 0.4, 3.0) * trace.cases,
    found: state('found', 0.4, 2.6) * trace.cases,
    wrongs: state('wrongs', 0.5, 0.6),
    last: state('last', 0.4, 2.6) * trace.cases,
    misses: state('misses', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_GOLD = 28, X_REPLY = 96, X_GRADE = [470, 590, 710], ROW_TOP = 104, ROW = 30, CHAR = 6.3;
export const rowY = (index) => ROW_TOP + index * ROW;
// The width of a text in the reply: measured by the canvas where it can measure, and counted in signs where it cannot.
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? text.length * CHAR;
// Where the number of a word begins and ends in the reply, without the signs before and after it.
export function spanOf(reply, place) {
  const word = wordsOf(reply)[place];
  const front = word.text.length - word.text.replace(BEFORE, '').length;
  const back = word.text.length - word.text.replace(AFTER, '').length;
  return [word.at + front, word.at + word.text.length - back];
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
  const { trace } = scene;
  const count = trace.cases;
  const word = (grade) => (grade ? 'right' : 'wrong');
  label(ctx, 'eight replies, graded two ways: is the gold answer in the text, or is it the last number', X_GOLD, 30, INK, 13);
  label(ctx, 'a person read every reply and marked it right or wrong; a grader is good when it gives the same marks', X_GOLD, 50, DIM);
  label(ctx, 'gold', X_GOLD, 80);
  label(ctx, 'reply', X_REPLY, 80);
  label(ctx, 'as shipped', X_GRADE[0], 80, RED);
  label(ctx, 'by the rule', X_GRADE[1], 80, GREEN);
  label(ctx, 'a person', X_GRADE[2], 80, INK);

  trace.rows.forEach((row, index) => {
    const appear = clamp01(scene.rows - index);
    if (appear <= 0) return;
    const y = rowY(index);
    ctx.globalAlpha = appear;
    label(ctx, row.gold, X_GOLD, y, INK);
    label(ctx, row.reply, X_REPLY, y, DIM);
    label(ctx, word(row.right), X_GRADE[2], y, INK);
    ctx.globalAlpha = 1;
    // What shipped: a red line under the place where the gold answer is found as a text, and its grade.
    const found = clamp01(scene.found - index);
    if (found > 0) {
      ctx.font = `10.5px ${MONO}`;
      if (row.found >= 0) {
        ctx.globalAlpha = found;
        ctx.fillStyle = RED;
        ctx.fillRect(X_REPLY + widthOf(ctx, row.reply.slice(0, row.found)), y + 3, widthOf(ctx, row.gold), 2);
        ctx.globalAlpha = 1;
      }
      say(found, word(row.shipped), X_GRADE[0], y, row.shipped !== row.right && scene.wrongs > 0 ? RED : DIM);
    }
    // The rule: a green frame around the last number of the reply, and its grade.
    const last = clamp01(scene.last - index);
    if (last > 0) {
      ctx.font = `10.5px ${MONO}`;
      if (row.lastWord !== null) {
        const [from, to] = spanOf(row.reply, row.lastWord);
        ctx.globalAlpha = last;
        ctx.strokeStyle = GREEN;
        ctx.strokeRect(X_REPLY + widthOf(ctx, row.reply.slice(0, from)) - 2.5, y - 11.5, widthOf(ctx, row.reply.slice(from, to)) + 5, 16);
        ctx.globalAlpha = 1;
      }
      say(last, word(row.ruled), X_GRADE[1], y, row.ruled !== row.right && scene.misses > 0 ? RED : DIM);
    }
  });

  const { practice } = trace;
  say(scene.shippedLine, `as shipped, the gold answer anywhere in the text: ${trace.shipped} of ${count} grades are those of a person`, X_GOLD, 386, RED);
  say(scene.ruleLine, `by the last number: ${trace.ruled} of ${count} grades are those of a person`, X_GOLD, 404, GREEN);
  say(scene.practiceLine, `practice: within one in a hundred of the gold answer counts as right: ${practice.agree} of ${practice.cases} grades, and not ${practice.shipped}`, X_GOLD, 422, AMBER);

  // The key.
  let x = X_GOLD;
  ctx.fillStyle = RED; ctx.fillRect(x, 447, 18, 2);
  label(ctx, 'where the gold answer is found as a text', x + 26, 451);
  x += 332;
  ctx.strokeStyle = GREEN; ctx.strokeRect(x + 0.5, 441.5, 18, 12);
  label(ctx, 'the last number of the reply', x + 26, 451);
  x += 250;
  label(ctx, 'red: not the grade of the person', x, 451, RED);
  ctx.globalAlpha = 1;
}
