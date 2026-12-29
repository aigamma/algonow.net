// The lesson's animation, without a DOM: the same contains, number_of,
// last_number, and by_last_number as solution.py (and the by_last_number of
// the practice answer, with its tolerance), run on the same cases
// (python/fixtures/cases.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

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

// The motion: how far a part drops into its place from above (a reply and its gold answer, a grade) or rises into it
// from below (a line of text), and how far a frame or a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the closing and the fading of a ring.
const RING_CLOSE = 0.3, RING_FADE = 0.4;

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
  const rows = state('cases', 0.4, 3.0) * trace.cases, found = state('found', 0.4, 2.6) * trace.cases, last = state('last', 0.4, 2.6) * trace.cases;
  const shippedLine = state('totals', 0.5, 0.5), ruleLine = state('totals', 1.4, 0.5), practiceLine = state('practice', 0.6, 0.5);

  // The motion, all of it on the way to the picture that the fields below describe: each reply drops into its row as
  // it fades in, with its gold answer and the grade of the person; each red line grows from its left as it fades in,
  // and the grade beside it drops in; each green frame closes in on its number as it fades in, and the grade of the
  // rule drops in; the lines of the results rise in; and rings close on what makes the point of a step, and fade once
  // they have made it.
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A part of a line of text after the text before it, and a column of texts from the first row to the last, each
  // `pad` px out.
  const piece = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  const column = (x, texts, pad) => ({ kind: 'column', x, top: rowY(0), bottom: rowY(texts.length - 1), texts, pad });
  const cases = trace.rows;
  const each = (count) => cases.map((row, index) => clamp01(count - index));
  const word = (grade) => (grade ? 'right' : 'wrong');
  // A part of a reply, from the place `from` to `to`; the gold answer where it is found in the reply, just around its
  // red line; and the green frame of the last number, 3 px out of it.
  const inReply = (row, index, from, to, pad) => piece(X_REPLY, rowY(index), row.reply.slice(0, from), row.reply.slice(from, to), pad);
  const foundIn = (row, index) => inReply(row, index, row.found, row.found + row.gold.length, 3);
  const frameOf = (row, index) => inReply(row, index, ...spanOf(row.reply, row.lastWord), 5.5);
  // The replies: once every row stands, the gold answers and the grades of the person.
  if (cases.length) {
    ringOn(column(X_GOLD, cases.map((row) => row.gold), 4), INK, 'cases', 3.45, 3.85);
    ringOn(column(X_GRADE[2], cases.map((row) => word(row.right)), 4), INK, 'cases', 3.45, 3.85);
  }
  // What shipped: the gold answer in each reply where it is found, once its line has grown.
  cases.forEach((row, index) => {
    const from = 0.4 + 2.6 * (index + 1) / cases.length + 0.05;
    if (row.found >= 0) ringOn(foundIn(row, index), RED, 'found', from, from + 0.4);
  });
  // Its wrong grades, as they turn red; then the gold answers found as a step on the way, then those found as a part
  // of another number, and then the right numbers written another way, which it does not find.
  const digit = (sign) => sign !== undefined && sign >= '0' && sign <= '9';
  cases.forEach((row, index) => {
    if (row.shipped === row.right) return;
    ringOn(piece(X_GRADE[0], rowY(index), '', word(row.shipped), 2), RED, 'wrongs', 0.6, 1.0);
    const inside = row.found >= 0 && (digit(row.reply[row.found - 1]) || digit(row.reply[row.found + row.gold.length]));
    if (row.found >= 0) ringOn(foundIn(row, index), RED, 'wrongs', inside ? 2.3 : 1.5, inside ? 2.7 : 1.9);
    else if (row.right && row.ruled) ringOn(inReply(row, index, ...spanOf(row.reply, row.lastWord), 2), INK, 'wrongs', 3.1, 3.5);
  });
  // The rule: once every frame stands, each last number that is the gold answer written another way, with the gold
  // answer.
  cases.forEach((row, index) => {
    if (!row.ruled || row.lastWord === null || row.reply.slice(...spanOf(row.reply, row.lastWord)) === row.gold) return;
    ringOn(piece(X_GOLD, rowY(index), '', row.gold, 2), GREEN, 'last', 3.2, 3.6);
    ringOn(frameOf(row, index), GREEN, 'last', 3.2, 3.6);
  });
  // Its wrong grade, as it turns red; the gold answer, with the answer of the reply; and then the last number that the
  // rule takes in its place.
  cases.forEach((row, index) => {
    if (row.ruled === row.right) return;
    ringOn(piece(X_GRADE[1], rowY(index), '', word(row.ruled), 2), RED, 'misses', 0.6, 1.0);
    if (row.found >= 0) {
      ringOn(piece(X_GOLD, rowY(index), '', row.gold, 2), INK, 'misses', 1.4, 1.8);
      ringOn(foundIn(row, index), INK, 'misses', 1.4, 1.8);
    }
    if (row.lastWord !== null) ringOn(frameOf(row, index), RED, 'misses', 2.2, 2.6);
  });
  // The results: how many grades each grader shares with the person; and in the practice, what counts as right, how
  // many grades it shares, and how many it would without.
  const [shippedText, ruleText, practiceText] = resultsOf(trace);
  const counted = (text, y, color, from) => {
    const cut = text.indexOf(': ') + 2;
    ringOn(piece(X_GOLD, y, text.slice(0, cut), text.slice(cut, text.indexOf(' are those')), 2), color, 'totals', from, from + 0.4);
  };
  counted(shippedText, 386, RED, 1.1);
  counted(ruleText, 404, GREEN, 2.1);
  const said = practiceText.lastIndexOf(': ') + 2, and = practiceText.indexOf(', and ') + ', and '.length;
  ringOn(piece(X_GOLD, 422, 'practice: ', practiceText.slice('practice: '.length, said - 2), 2), AMBER, 'practice', 1.3, 1.7);
  ringOn(piece(X_GOLD, 422, practiceText.slice(0, said), practiceText.slice(said, and - ', and '.length), 2), AMBER, 'practice', 2.2, 2.6);
  ringOn(piece(X_GOLD, 422, practiceText.slice(0, and), practiceText.slice(and), 2), AMBER, 'practice', 3.0, 3.4);
  const motion = { rings, rows: each(rows), found: each(found), last: each(last), texts: { shippedLine, ruleLine, practiceLine } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    // How many replies are shown so far, and how many have their grade from each grader.
    rows,
    found,
    wrongs: state('wrongs', 0.5, 0.6),
    last,
    misses: state('misses', 0.5, 0.6),
    shippedLine,
    ruleLine,
    practiceLine,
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

// The three lines of the results: as shipped, by the last number, and of the practice.
export function resultsOf(trace) {
  const { practice } = trace;
  return [`as shipped, the gold answer anywhere in the text: ${trace.shipped} of ${trace.cases} grades are those of a person`,
    `by the last number: ${trace.ruled} of ${trace.cases} grades are those of a person`,
    `practice: within one in a hundred of the gold answer counts as right: ${practice.agree} of ${practice.cases} grades, and not ${practice.shipped}`];
}
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], rows: [], found: [], last: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a part of a line of text, from the left of its first sign to the right of its last; or a column
// of texts, from the first row to the last and as wide as its widest text; each `pad` px out.
function boxOf(ctx, ring) {
  ctx.font = `10.5px ${MONO}`;
  if (ring.kind === 'column') return [ring.x - ring.pad, ring.top - 9 - ring.pad, Math.max(...ring.texts.map((text) => widthOf(ctx, text))) + 2 * ring.pad, ring.bottom - ring.top + 11 + 2 * ring.pad];
  return [ring.x + widthOf(ctx, ring.before) - ring.pad, ring.y - 9 - ring.pad, widthOf(ctx, ring.text) + 2 * ring.pad, 11 + 2 * ring.pad];
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion || REST;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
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
    // The reply drops into its row as it fades in, with its gold answer and the grade of the person.
    const lift = away(got(m.rows, index));
    ctx.globalAlpha = appear;
    label(ctx, row.gold, X_GOLD, y - lift, INK);
    label(ctx, row.reply, X_REPLY, y - lift, DIM);
    label(ctx, word(row.right), X_GRADE[2], y - lift, INK);
    ctx.globalAlpha = 1;
    // What shipped: a red line under the place where the gold answer is found as a text, and its grade.
    const found = clamp01(scene.found - index);
    if (found > 0) {
      ctx.font = `10.5px ${MONO}`;
      // The red line grows from its left as it fades in, and the grade drops in beside it.
      const grown = got(m.found, index);
      if (row.found >= 0) {
        ctx.globalAlpha = found;
        ctx.fillStyle = RED;
        ctx.fillRect(X_REPLY + widthOf(ctx, row.reply.slice(0, row.found)), y + 3, widthOf(ctx, row.gold) * (grown === 1 ? 1 : ease(grown)), 2);
        ctx.globalAlpha = 1;
      }
      say(found, word(row.shipped), X_GRADE[0], y - away(grown), row.shipped !== row.right && scene.wrongs > 0 ? RED : DIM);
    }
    // The rule: a green frame around the last number of the reply, and its grade.
    const last = clamp01(scene.last - index);
    if (last > 0) {
      ctx.font = `10.5px ${MONO}`;
      // The green frame closes in on its number as it fades in, and the grade drops in.
      const closed = got(m.last, index);
      if (row.lastWord !== null) {
        const [from, to] = spanOf(row.reply, row.lastWord);
        const out = CLOSE_IN * (1 - ease(closed));
        ctx.globalAlpha = last;
        ctx.strokeStyle = GREEN;
        ctx.strokeRect(X_REPLY + widthOf(ctx, row.reply.slice(0, from)) - 2.5 - out, y - 11.5 - out, widthOf(ctx, row.reply.slice(from, to)) + 5 + 2 * out, 16 + 2 * out);
        ctx.globalAlpha = 1;
      }
      say(last, word(row.ruled), X_GRADE[1], y - away(closed), row.ruled !== row.right && scene.misses > 0 ? RED : DIM);
    }
  });

  // The lines of the results rise in as they fade in.
  const rise = (key) => away(got(m.texts, key));
  const [shippedText, ruleText, practiceText] = resultsOf(trace);
  say(scene.shippedLine, shippedText, X_GOLD, 386 + rise('shippedLine'), RED);
  say(scene.ruleLine, ruleText, X_GOLD, 404 + rise('ruleLine'), GREEN);
  say(scene.practiceLine, practiceText, X_GOLD, 422 + rise('practiceLine'), AMBER);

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

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const edge = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(edge[0] - out, edge[1] - out, edge[2] + 2 * out, edge[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
