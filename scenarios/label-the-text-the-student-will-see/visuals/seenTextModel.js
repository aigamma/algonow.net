// The lesson's animation, without a DOM: the same teacher, cut, labels_shipped,
// labels_seen, and changed as solution.py (and the cut of the practice
// answer), run on the same twelve tickets (python/fixtures/tickets.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many rows of each part are drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = trace.tickets.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, limit: trace.limit, tickets: trace.tickets, changed: trace.changed, practice: trace.practice,
    listed: state('intro', 0.4, 1.8) * rows,
    requests: state('request', 0.6, 1.8) * rows,
    cutLine: state('cut', 0.5, 0.8),
    wholeRows: state('shipped', 0.6, 2.0) * rows,
    seenRows: state('rule', 0.6, 2.0) * rows,
    shippedLine: state('shipped', 3.2, 0.5),
    ruleLine: state('rule', 3.2, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', WORD = '#3a4560', GONE = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_ID = 28, X0 = 80, CELL = 16, PITCH = 18, X_WHOLE = 580, X_SEEN = 740, ROW_TOP = 82, ROW = 22;
export const rowY = (place) => ROW_TOP + place * ROW;
export const cellX = (place) => X0 + place * PITCH;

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
  const rows = scene.tickets.length;
  const cutShown = scene.cutLine > 0;
  label(ctx, 'twelve tickets word by word: what the teacher labels, and what the student sees', X_ID, 30, INK, 13);
  label(ctx, 'the words of each ticket', X0, 66, DIM);
  if (scene.wholeRows > 0) label(ctx, 'from the whole text', X_WHOLE, 66, DIM);
  if (scene.seenRows > 0) label(ctx, 'from the cut text', X_SEEN, 66, DIM);

  scene.tickets.forEach((ticket, place) => {
    const appear = clamp01(scene.listed - place);
    if (appear <= 0) return;
    const y = rowY(place);
    say(appear, ticket.ticket, X_ID, y + 14, DIM);
    ctx.globalAlpha = appear;
    const lit = clamp01(scene.requests - place) > 0;
    for (let word = 0; word < ticket.words; word += 1) {
      const past = cutShown && word >= scene.limit;
      const decides = lit && ticket.decides === word;
      ctx.fillStyle = decides ? INK : (past ? GONE : WORD);
      ctx.fillRect(cellX(word), y + 4, CELL, 12);
      // The request of a ticket, where the student does not see it.
      if (decides && past) {
        ctx.strokeStyle = RED;
        ctx.lineWidth = 2;
        ctx.strokeRect(cellX(word) - 2, y + 2, CELL + 4, 16);
        ctx.lineWidth = 1;
      }
    }
    ctx.globalAlpha = 1;
    say(clamp01(scene.wholeRows - place), ticket.whole, X_WHOLE, y + 14, ticket.changed ? RED : INK);
    say(clamp01(scene.seenRows - place), ticket.seen, X_SEEN, y + 14, GREEN);
  });

  // The cut: the student reads what stands left of this line.
  if (cutShown) {
    ctx.globalAlpha = scene.cutLine;
    ctx.fillStyle = INK;
    ctx.fillRect(cellX(scene.limit) - 2, ROW_TOP - 4, 1, rows * ROW + 4);
    label(ctx, `${scene.limit} words`, cellX(scene.limit) - 2, rowY(rows) + 16, INK, 10.5, 'center');
    ctx.globalAlpha = 1;
  }

  const moved = scene.changed.length;
  say(scene.shippedLine, `as shipped, labeled from the whole text: ${moved} of ${rows} labels name a request that the student never sees`, X_ID, 384, RED);
  say(scene.ruleLine, `cut first, then labeled: every label can be read from the student's text, and ${moved} tickets are known to need a longer look`, X_ID, 402, GREEN);
  say(scene.practiceLine, `practice: with ${scene.practice.head} words from the start and ${scene.practice.tail} from the end, ${scene.practice.changed.length} label of ${rows} depends on unseen words`, X_ID, 420, AMBER);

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
}
