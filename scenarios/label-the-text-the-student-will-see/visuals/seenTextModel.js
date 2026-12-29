// The lesson's animation, without a DOM: the same teacher, cut, labels_shipped,
// labels_seen, and changed as solution.py (and the cut of the practice
// answer), run on the same twelve tickets (python/fixtures/tickets.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
// In motion a part comes DROP px into its place, a box grows from its left over 0.2 seconds, the boxes of a row
// 0.04 seconds apart, and a ring closes in on its part from CLOSE_IN px out: 0.3 seconds to close, and 0.4 to fade
// once it has closed.
export const DROP = 8, CLOSE_IN = 6;
const RING_CLOSE = 0.3, RING_FADE = 0.4, COME = 0.4, GROW = 0.2, PACE = 0.04;

const wordsOf = (text) => text.split(/[ \t\n\r\v\f]+/).filter((word) => word !== '');

// teacher: the first sign that the text holds, and "question" when it holds none.
export function teacher(text, signs) {
  const lowered = text.toLowerCase();
  for (const [sign, label] of signs) if (lowered.includes(sign)) return label;
  return 'question';
}

// cut: the text as the student sees it, its first `limit` words.
export const cut = (text, limit) => wordsOf(text).slice(0, limit).join(' ');

// cut, from the practice answer: all of a short text, and of a longer one its first limit // 2 words and its last words, `limit` in all.
export function cutBothEnds(text, limit) {
  const words = wordsOf(text);
  if (words.length <= limit) return words.join(' ');
  const head = Math.floor(limit / 2);
  return [...words.slice(0, head), ...words.slice(words.length - (limit - head))].join(' ');
}

// changed: the tickets whose label depends on words that the cut removes.
export const changed = (tickets, limit, signs, cutter = cut) => tickets.filter(([, text]) => teacher(text, signs) !== teacher(cutter(text, limit), signs)).map(([ticket]) => ticket);

export function buildTrace(data) {
  const { limit, signs, tickets } = data;
  const moved = changed(tickets, limit, signs);
  const head = Math.floor(limit / 2);
  return {
    limit,
    tickets: tickets.map(([ticket, text]) => {
      const words = wordsOf(text);
      const whole = teacher(text, signs);
      const sign = signs.find(([, label]) => label === whole);
      const decides = sign ? words.findIndex((word) => word.toLowerCase().includes(sign[0])) : -1;
      return { ticket, words: words.length, decides: decides < 0 ? null : decides, whole, seen: teacher(cut(text, limit), signs), changed: moved.includes(ticket) };
    }),
    changed: moved,
    practice: { head, tail: limit - head, changed: changed(tickets, limit, signs, cutBothEnds) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the word that
// carries the request, the cut, the labels of the whole text, the labels of
// the cut text, the totals, and the practice variation.
const DURATION = { intro: 4.2, request: 4.4, cut: 4.4, shipped: 4.6, rule: 4.6, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const total = trace.tickets.length;
  const counts = trace.tickets.map((ticket) => ticket.words);
  const late = trace.tickets.filter((ticket) => ticket.decides !== null && ticket.decides >= trace.limit).length;
  const longer = trace.tickets.filter((ticket) => ticket.words > trace.limit).length;
  const moved = trace.changed.length;
  push('intro', `${total} tickets, each drawn as a row of its words: from ${Math.min(...counts)} words to ${Math.max(...counts)}.`);
  push('request', `In most tickets one word carries the request. In ${late} of them it stands near the end, after the story.`);
  push('cut', `The student reads the first ${trace.limit} words. Everything right of the line is cut off: ${longer} tickets are longer than that.`);
  push('shipped', `As shipped, the teacher labels the whole ticket. ${moved} of ${total} labels name a request that the student never sees.`);
  push('rule', `Cut first, and then label: the teacher sees what the student sees. Those ${moved} tickets look like a question, and every label can be read from the cut text.`);
  push('totals', `${total - moved} of ${total} labels are the same both ways. The other ${moved} are the tickets that no student with this cut can get right by reading.`);
  push('practice', `Practice variation: ${trace.practice.head} words from the start and ${trace.practice.tail} from the end. Then ${trace.practice.changed.length} label of ${total} depends on words that the student never sees.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', WORD = '#3a4560', GONE = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';

// The lines under the rows that a ring points into, each in pieces: the line as shipped (what comes before the count,
// the count, and the rest), the line of the rule (what comes before, what can be read, and the rest), and the line of
// the practice variation (what comes before, the words that the student reads, a comma, the count, and the rest). The
// drawing joins them into the same texts as before.
export function linesOf(trace) {
  const rows = trace.tickets.length, moved = trace.changed.length, { head, tail, changed: still } = trace.practice;
  return {
    shipped: ['as shipped, labeled from the whole text: ', `${moved} of ${rows} labels`, ' name a request that the student never sees'],
    rule: ['cut first, then labeled: ', "every label can be read from the student's text", `, and ${moved} tickets are known to need a longer look`],
    practice: ['practice: ', `with ${head} words from the start and ${tail} from the end`, ', ', `${still.length} label of ${rows}`, ' depends on unseen words'],
  };
}
// Where a cubic in and out reaches `share` of its way: the progress p with ease(p) = share.
export const unease = (share) => (share < 0.5 ? Math.cbrt(share / 4) : 1 - Math.cbrt(2 * (1 - share)) / 2);

// The drawable state at `elapsed` seconds: how many rows of each part are drawn, the caption, and the motion: how far
// each part has come, and the rings.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // 1 once `from` seconds of the step `kind` have gone, and 0 before.
  const after = (kind, from) => (beatIndex > indexOf(kind) || (beatIndex === indexOf(kind) && local >= from) ? 1 : 0);
  const rows = trace.tickets.length;
  const { tickets } = trace;
  const cutLine = state('cut', 0.5, 0.8);
  const shippedLine = state('shipped', 3.2, 0.5), ruleLine = state('rule', 3.2, 0.5), practiceLine = state('practice', 0.6, 0.5);

  // In motion. Each row comes at the moment that it is counted in: its name drops into place, and the box of each word
  // grows in from its left, one word after another. The word that carries the request of a row lights from its left as
  // the row is counted in. The line of the cut grows down from its top; the words past it go dark row by row as its
  // end passes the middle of the row, and there the outline of a request that is cut off closes in. Its label drops in
  // under it once it is down. Each label drops into place as it is counted in, and so does each head.
  const at = (from, span, place) => from + span * place / Math.max(1, rows);
  const longest = tickets.reduce((most, ticket) => Math.max(most, ticket.words), 0);
  // The boxes of a row come PACE seconds apart, or closer for a long ticket, so that every row is in well before the
  // step ends.
  const pace = Math.min(PACE, 1 / Math.max(1, longest - 1));
  // When the end of the line of the cut passes the middle of the boxes of a row.
  const passAt = (place) => 0.5 + 0.8 * unease((ROW * place + 14) / (rows * ROW + 4));
  const rowsAt = (kind, from, span, duration) => tickets.map((unused, place) => state(kind, at(from, span, place), duration));
  const motion = { ids: rowsAt('intro', 0.4, 1.8, COME), cells: tickets.map((ticket, place) => Array.from({ length: ticket.words }, (unused, word) => state('intro', at(0.4, 1.8, place) + pace * word, GROW))),
    lit: rowsAt('request', 0.6, 1.8, GROW), line: cutLine, past: tickets.map((unused, place) => after('cut', passAt(place))), outline: tickets.map((unused, place) => state('cut', passAt(place), RING_CLOSE)),
    words: state('cut', 1.3, COME), whole: rowsAt('shipped', 0.6, 2.0, COME), seen: rowsAt('rule', 0.6, 2.0, COME), heads: { whole: state('shipped', 0.6, COME), seen: state('rule', 0.6, COME) },
    texts: { shippedLine, ruleLine, practiceLine } };

  // The rings: each closes in on a part that its step points at, and is gone before the step ends.
  const rings = [];
  const ringOn = (spec, color, kind, start) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, start, RING_CLOSE), gone = ramp(local, start + 0.35, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // The boxes of `count` words of a row from the word `from`; the outline of a request; a part of a text.
  const boxes = (place, from, count, pad = 2) => ({ box: [cellX(from), rowY(place) + 4, (count - 1) * PITCH + CELL, 12], pad });
  const outlined = (place, word) => ({ box: [cellX(word) - 2, rowY(place) + 2, CELL + 4, 16], pad: 2 });
  const part = (x, y, before, text) => ({ x, y, before, text, pad: 2 });
  // Several rings one after another over a window of `span` seconds.
  const spread = (from, span, k, count) => from + span * k / Math.max(1, count - 1);
  const lines = linesOf(trace);
  const placed = tickets.map((ticket, place) => [ticket, place]);
  // The rows with the fewest words, and then the rows with the most.
  const counts = tickets.map((ticket) => ticket.words).filter((words) => words > 0);
  placed.forEach(([ticket, place]) => {
    if (ticket.words > 0 && ticket.words === Math.min(...counts)) ringOn(boxes(place, 0, ticket.words, 3), INK, 'intro', 2.9);
    if (ticket.words > 0 && ticket.words === Math.max(...counts)) ringOn(boxes(place, 0, ticket.words, 3), INK, 'intro', 3.3);
  });
  // Each request that stands past the cut, one after another.
  const late = placed.filter(([ticket]) => ticket.decides !== null && ticket.decides >= trace.limit);
  late.forEach(([ticket, place], k) => ringOn(boxes(place, ticket.decides, 1), INK, 'request', spread(2.7, 0.8, k, late.length)));
  // The words that are cut off from each ticket longer than the cut, one ticket after another.
  const longer = placed.filter(([ticket]) => ticket.words > trace.limit);
  longer.forEach(([ticket, place], k) => ringOn(boxes(place, trace.limit, ticket.words - trace.limit, 3), INK, 'cut', spread(2.0, 1.4, k, longer.length)));
  // As shipped: each label that names a request that the student never sees, as it lands, and then how many there are.
  // With the rule: the label of each of those tickets from the cut text, as it lands, and then that every label can be
  // read.
  placed.forEach(([ticket, place]) => {
    if (!ticket.changed) return;
    ringOn(part(X_WHOLE, rowY(place) + 14, '', ticket.whole), RED, 'shipped', at(0.6, 2.0, place) + COME);
    ringOn(part(X_SEEN, rowY(place) + 14, '', ticket.seen), GREEN, 'rule', at(0.6, 2.0, place) + COME);
  });
  ringOn(part(X_ID, 384, lines.shipped[0], lines.shipped[1]), RED, 'shipped', 3.8);
  ringOn(part(X_ID, 402, lines.rule[0], lines.rule[1]), GREEN, 'rule', 3.8);
  // The totals: the two labels of each ticket on which they agree, one ticket after another, and then each request that
  // is cut off.
  const same = placed.filter(([ticket]) => !ticket.changed);
  same.forEach(([ticket, place], k) => ringOn({ x: X_WHOLE, to: X_SEEN, y: rowY(place) + 14, text: ticket.seen, pad: 2 }, INK, 'totals', spread(0.4, 1.2, k, same.length)));
  const lost = late.filter(([ticket]) => ticket.changed);
  lost.forEach(([ticket, place], k) => ringOn(outlined(place, ticket.decides), RED, 'totals', spread(2.2, 1.2, k, lost.length)));
  // The practice variation: the words that the student reads, how many labels still depend on unseen words, and the
  // request of each such ticket.
  ringOn(part(X_ID, 420, lines.practice[0], lines.practice[1]), AMBER, 'practice', 1.3);
  ringOn(part(X_ID, 420, lines.practice.slice(0, 3).join(''), lines.practice[3]), AMBER, 'practice', 1.9);
  // A request before the cut that the practice cut does not show has no outline: its box is rung.
  const unseen = placed.filter(([ticket]) => ticket.decides !== null && trace.practice.changed.includes(ticket.ticket));
  unseen.forEach(([ticket, place], k) => ringOn(ticket.decides >= trace.limit ? outlined(place, ticket.decides) : boxes(place, ticket.decides, 1), AMBER, 'practice', spread(2.5, 0.8, k, unseen.length)));

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, limit: trace.limit, tickets: trace.tickets, changed: trace.changed, practice: trace.practice,
    listed: state('intro', 0.4, 1.8) * rows,
    requests: state('request', 0.6, 1.8) * rows,
    cutLine,
    wholeRows: state('shipped', 0.6, 2.0) * rows,
    seenRows: state('rule', 0.6, 2.0) * rows,
    shippedLine,
    ruleLine,
    practiceLine,
    finished,
    motion: { ...motion, rings } };
}

// ------------------------------------------------------------------ drawing

const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_ID = 28, X0 = 80, CELL = 16, PITCH = 18, X_WHOLE = 580, X_SEEN = 740, ROW_TOP = 82, ROW = 22;
export const rowY = (place) => ROW_TOP + place * ROW;
export const cellX = (place) => X0 + place * PITCH;

// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], ids: [], cells: [], lit: [], past: [], outline: [], whole: [], seen: [], heads: {}, texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
export const CHAR = 6.3;
// The width of a text under the rows: measured by the canvas in its size where it can measure, and counted in signs
// where it cannot.
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// The box of a ring, `pad` px out: around boxes of a row, around a part of a text from the left of its first sign to the
// right of its last, or from the left of one text to the right of another (`to`), and from the top of a text to its
// foot.
function boxOf(ctx, ring) {
  if (ring.box) return [ring.box[0] - ring.pad, ring.box[1] - ring.pad, ring.box[2] + 2 * ring.pad, ring.box[3] + 2 * ring.pad];
  const left = ring.x + widthOf(ctx, ring.before || '');
  const right = ring.to === undefined ? left + widthOf(ctx, ring.text) : ring.to + widthOf(ctx, ring.text);
  return [left - ring.pad, ring.y - 9 - ring.pad, right - left + 2 * ring.pad, 11 + 2 * ring.pad];
}

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  const m = scene.motion || REST;
  const off = (key) => away(got(m.texts, key));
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
  const rows = scene.tickets.length;
  const cutShown = scene.cutLine > 0;
  label(ctx, 'twelve tickets word by word: what the teacher labels, and what the student sees', X_ID, 30, INK, 13);
  label(ctx, 'the words of each ticket', X0, 66, DIM);
  // In motion each head drops into place as it fades in.
  const wholeHead = got(m.heads, 'whole'), seenHead = got(m.heads, 'seen');
  if (scene.wholeRows > 0) say(wholeHead, 'from the whole text', X_WHOLE, 66 - away(wholeHead), DIM);
  if (scene.seenRows > 0) say(seenHead, 'from the cut text', X_SEEN, 66 - away(seenHead), DIM);

  scene.tickets.forEach((ticket, place) => {
    const appear = clamp01(scene.listed - place);
    if (appear <= 0) return;
    const y = rowY(place);
    say(appear, ticket.ticket, X_ID, y + 14 - away(got(m.ids, place)), DIM);
    ctx.globalAlpha = appear;
    const lit = clamp01(scene.requests - place) > 0;
    // In motion the words past the cut go dark once the line of the cut has passed the row.
    const passed = got(m.past, place) >= 1;
    for (let word = 0; word < ticket.words; word += 1) {
      // In motion the box of a word grows in from its left.
      const wide = CELL * ease(got(m.cells[place], word));
      if (wide <= 0) continue;
      const past = cutShown && passed && word >= scene.limit;
      const decides = lit && ticket.decides === word;
      // In motion the word that carries the request lights from its left.
      const lighting = decides ? got(m.lit, place) : 1;
      ctx.fillStyle = decides && lighting >= 1 ? INK : (past ? GONE : WORD);
      ctx.fillRect(cellX(word), y + 4, wide, 12);
      // A request is lit from the moment its row is counted in, so while it is drawn its lighting is never 0.
      if (decides && lighting < 1) {
        ctx.fillStyle = INK;
        ctx.fillRect(cellX(word), y + 4, wide * ease(lighting), 12);
      }
      // The request of a ticket, where the student does not see it. In motion its outline closes in from a little way
      // out as it fades in.
      const closing = got(m.outline, place);
      if (decides && past && closing > 0) {
        const out = CLOSE_IN * (1 - ease(closing));
        ctx.globalAlpha = appear * closing;
        ctx.strokeStyle = RED;
        ctx.lineWidth = 2;
        ctx.strokeRect(cellX(word) - 2 - out, y + 2 - out, CELL + 4 + 2 * out, 16 + 2 * out);
        ctx.lineWidth = 1;
        ctx.globalAlpha = appear;
      }
    }
    ctx.globalAlpha = 1;
    // In motion each label drops into place.
    say(clamp01(scene.wholeRows - place), ticket.whole, X_WHOLE, y + 14 - away(got(m.whole, place)), ticket.changed ? RED : INK);
    say(clamp01(scene.seenRows - place), ticket.seen, X_SEEN, y + 14 - away(got(m.seen, place)), GREEN);
  });

  // The cut: the student reads what stands left of this line. In motion the line grows down from its top, and its
  // label drops in under it once it is down.
  if (cutShown) {
    ctx.globalAlpha = scene.cutLine;
    ctx.fillStyle = INK;
    ctx.fillRect(cellX(scene.limit) - 2, ROW_TOP - 4, 1, (rows * ROW + 4) * ease(got(m, 'line')));
    const below = got(m, 'words');
    if (below > 0) {
      ctx.globalAlpha = scene.cutLine * below;
      label(ctx, `${scene.limit} words`, cellX(scene.limit) - 2, rowY(rows) + 16 - away(below), INK, 10.5, 'center');
    }
    ctx.globalAlpha = 1;
  }

  // In motion each line rises into its place as it fades in.
  const lines = linesOf(scene);
  say(scene.shippedLine, lines.shipped.join(''), X_ID, 384 + off('shippedLine'), RED);
  say(scene.ruleLine, lines.rule.join(''), X_ID, 402 + off('ruleLine'), GREEN);
  say(scene.practiceLine, lines.practice.join(''), X_ID, 420 + off('practiceLine'), AMBER);

  // The key.
  let x = X_ID;
  ctx.fillStyle = WORD; ctx.fillRect(x, 452, CELL, 12);
  label(ctx, 'a word', x + 24, 462);
  x += 90;
  ctx.fillStyle = INK; ctx.fillRect(x, 452, CELL, 12);
  label(ctx, 'the word that carries the request', x + 24, 462);
  x += 260;
  ctx.fillStyle = INK; ctx.fillRect(x + 2, 452, CELL, 12);
  ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.strokeRect(x, 450, CELL + 4, 16); ctx.lineWidth = 1;
  label(ctx, 'a request that is cut off', x + 30, 462);
  ctx.globalAlpha = 1;

  // The rings, over everything: each closes in on its part from a little way out, and fades once it has closed.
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
