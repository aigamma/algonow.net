// The lesson's animation, without a DOM: the same gap, ordered, by_hour,
// by_pause, and whole as solution.py (and the by_pause of the practice answer
// and of the practice file as shipped), run on the same messages
// (python/fixtures/messages.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// gap: the minutes from one time to a later one. The times carry no zone, and
// they are read as UTC here, so that no clock change of the reader's own zone
// gets into a difference.
export const gap = (earlier, later) => (Date.parse(`${later}:00Z`) - Date.parse(`${earlier}:00Z`)) / 60000;

// ordered: the messages by user, and by time for each user.
const before = (one, other) => (one < other ? -1 : (one > other ? 1 : 0));
export const ordered = (messages) => [...messages].sort((one, other) => before(one[0], other[0]) || before(one[1], other[1]));

// by_hour: what shipped, a session is one user in one clock hour.
export function byHour(messages) {
  const sessions = new Map();
  for (const message of ordered(messages)) {
    const key = `${message[0]}|${message[1].slice(0, 13)}`;
    if (!sessions.has(key)) sessions.set(key, []);
    sessions.get(key).push(message);
  }
  return [...sessions.values()];
}

// by_pause: a session is a run of one user's messages in which no gap is over `pause` minutes. With
// `button`, as in the practice answer, a message that the user began with New chat starts a session too.
export function byPause(messages, pause, button = false) {
  const sessions = [];
  let previous = null;
  for (const message of ordered(messages)) {
    const newUser = previous === null || message[0] !== previous[0];
    if (newUser || (button && message[3] === 'new') || gap(previous[1], message[1]) > pause) sessions.push([]);
    sessions[sessions.length - 1].push(message);
    previous = message;
  }
  return sessions;
}

// A message without its button, as one text, and a list of messages as one text that does not depend on their order.
const nameOf = (message) => message.slice(0, 3).join('|');
const signature = (list) => list.map(nameOf).sort().join(';');

// whole: how many conversations come out as exactly one session, and how many conversations there are.
export function whole(sessions, messages) {
  const together = new Map();
  for (const message of messages) {
    const key = `${message[0]}|${message[2]}`;
    if (!together.has(key)) together.set(key, []);
    together.get(key).push(message);
  }
  const made = sessions.map(signature);
  let count = 0;
  for (const conversation of together.values()) count += made.filter((one) => one === signature(conversation)).length;
  return [count, together.size];
}

export function buildTrace(data) {
  const { messages, pause, practice } = data;
  const shipped = byHour(messages);
  const ruled = byPause(messages, pause);
  const button = byPause(practice, pause, true);
  const asShipped = byPause(practice, pause);
  const users = [...new Set(messages.map((message) => message[0]))].sort();
  const lanes = users.map((user) => {
    const mine = ordered(messages).filter((message) => message[0] === user).map(nameOf);
    const spans = (sessions) => sessions.filter((session) => session[0][0] === user).map((session) => [mine.indexOf(nameOf(session[0])), mine.indexOf(nameOf(session[session.length - 1]))]);
    const rows = ordered(messages).filter((message) => message[0] === user).map((message, place, all) => ({ time: message[1].slice(11), conversation: message[2], gap: place === 0 ? null : gap(all[place - 1][1], message[1]) }));
    return { user, messages: rows, byHour: spans(shipped), byPause: spans(ruled), byButton: spans(button),
      pressed: ordered(practice).filter((message) => message[0] === user && message[3] === 'new').map((message) => mine.indexOf(nameOf(message))) };
  });
  return { pause, lanes, conversations: whole(ruled, messages)[1],
    shipped: { sessions: shipped.length, whole: whole(shipped, messages)[0] }, ruled: { sessions: ruled.length, whole: whole(ruled, messages)[0] },
    practice: { sessions: button.length, whole: whole(button, practice)[0], shipped: { sessions: asShipped.length, whole: whole(asShipped, practice)[0] } } };
}

// ---------------------------------------------------------------- reading the trace

// What a list of sessions does to the conversations of one user: the conversations that are spread over more than
// one session, each with the place where it is cut, and the sessions that hold more than one conversation.
function mistakes(lane, spans) {
  const sessionOf = (place) => spans.findIndex(([first, last]) => place >= first && place <= last);
  const cut = [];
  const glued = [];
  lane.messages.forEach((row, place) => {
    if (place > 0 && lane.messages[place - 1].conversation === row.conversation && sessionOf(place - 1) !== sessionOf(place)) cut.push({ conversation: row.conversation, place });
  });
  for (const [first, last] of spans) {
    const inside = [...new Set(lane.messages.slice(first, last + 1).map((row) => row.conversation))];
    if (inside.length > 1) glued.push({ conversations: inside, place: lane.messages.findIndex((row, place) => place > first && row.conversation !== lane.messages[first].conversation) });
  }
  return { cut, glued };
}
// All mistakes of one way to cut, over every user.
export function mistakesOf(trace, way) {
  const cut = [];
  const glued = [];
  trace.lanes.forEach((lane, index) => {
    const found = mistakes(lane, lane[way]);
    for (const one of found.cut) cut.push({ ...one, lane: index });
    for (const one of found.glued) glued.push({ ...one, lane: index, gap: lane.messages[one.place].gap });
  });
  return { cut, glued };
}
const listOf = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words.join(''));
const capital = (words) => words.charAt(0).toUpperCase() + words.slice(1);

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The messages, the minutes
// between them, the sessions by clock hour, what they get wrong, the sessions
// by pause, the two results, and the practice variation.
const DURATION = { messages: 4.6, gaps: 4.0, hour: 4.4, hourWrong: 4.6, pause: 4.8, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const count = trace.lanes.reduce((total, lane) => total + lane.messages.length, 0);
  const all = trace.conversations;
  const inside = [];
  const between = [];
  for (const lane of trace.lanes) lane.messages.forEach((row, place) => { if (place > 0) (lane.messages[place - 1].conversation === row.conversation ? inside : between).push(row.gap); });
  const byHour = mistakesOf(trace, 'byHour');
  const byPause = mistakesOf(trace, 'byPause');
  const gluedByHour = listOf(byHour.glued.flatMap((one) => one.conversations));
  const gluedByPause = byPause.glued[0];
  push('messages', `${count} messages of ${trace.lanes.length} users. A person who read them put them into ${all} conversations: the color under each message, and the word below it.`);
  push('gaps', `Between two messages of a user: the minutes that passed. Inside a conversation it is ${Math.max(...inside)} minutes at most here, and between two conversations ${listOf(between.map(String))}.`);
  push('hour', `As shipped, a session is one user in one clock hour: ${trace.shipped.sessions} sessions.`);
  push('hourWrong', `The full hour falls inside ${listOf(byHour.cut.map((one) => one.conversation))} and cuts them in two, and ${gluedByHour} share one session. Whole conversations: ${trace.shipped.whole} of ${all}.`);
  push('pause', `By pause, a session ends where the gap is over ${trace.pause} minutes: ${trace.ruled.sessions} sessions, and whole conversations: ${trace.ruled.whole} of ${all}. ${capital(listOf(gluedByPause.conversations))} are ${gluedByPause.gap} minutes apart, so no pause tells them apart.`);
  push('totals', `The same log, two ways. Whole conversations: ${trace.shipped.whole} of ${all} by clock hour, and ${trace.ruled.whole} of ${all} by pause.`);
  push('practice', `Practice variation: the log also says where the user pressed New chat. With that there are ${trace.practice.sessions} sessions, and whole conversations: ${trace.practice.whole} of ${all}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

export const DROP = 8, CLOSE_IN = 6;   // px a text or a box drops (or rises) into place; px a ring closes in from
const LAND = 0.35, GROW = 0.45, RING_CLOSE = 0.3, RING_FADE = 0.4;

// The boxes the rings close on: a number or a word of 9.5 px centred at x on its line, at 5.7 px a character, and
// a run of message boxes of one row with the words under them.
const wordBox = (x, y, words) => { const wide = Math.ceil(words.length * 5.7) + 8; return [x - wide / 2, y - 10, wide, 13]; };
const runBox = (first, last, top) => [boxX(first) - 5, top - 3, boxX(last) + BOX_W - boxX(first) + 10, 44];
// The sessions of one way that are exactly one conversation: every message of that conversation, and no other.
const wholeSessions = (trace, way) => trace.lanes.flatMap((lane, index) => lane[way].filter(([first, last]) => {
  const conversation = lane.messages[first].conversation;
  return lane.messages.every((row, place) => (place >= first && place <= last) === (row.conversation === conversation));
}).map(([first, last]) => ({ lane: index, first, last })));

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
  const count = trace.lanes.reduce((total, lane) => total + lane.messages.length, 0);
  const into = (kind, at, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, at, duration) : 0));
  // A ring closes on a box `at` seconds into the step and fades from `goneAt`.
  const rings = [];
  const ringOn = (box, color, at, goneAt) => {
    const close = ramp(local, at, RING_CLOSE);
    const gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ box, color, close, gone });
  };
  const gapBox = ({ lane, place }) => wordBox(gapX(place), LANE_TOP[lane] + 14, String(trace.lanes[lane].messages[place].gap));
  const between = [];
  const overPause = [];
  trace.lanes.forEach((lane, index) => lane.messages.forEach((row, place) => {
    if (place > 0 && lane.messages[place - 1].conversation !== row.conversation) between.push({ lane: index, place });
    if (place > 0 && row.gap > trace.pause) overPause.push({ lane: index, place });
  }));
  const byHour = mistakesOf(trace, 'byHour');
  const byPause = mistakesOf(trace, 'byPause');
  // The minutes between two conversations, one after another, as the caption names them.
  if (beat.kind === 'gaps') between.forEach((one, k) => ringOn(gapBox(one), INK, 1.4 + 0.5 * k, 2.2 + 0.5 * k));
  // By clock hour: the two messages on each side of a full hour that cuts a conversation, and then the two messages
  // where one session goes on from one conversation into the next.
  if (beat.kind === 'hourWrong') {
    byHour.cut.forEach((one, k) => ringOn(runBox(one.place - 1, one.place, LANE_TOP[one.lane]), RED, 0.9 + 0.3 * k, 1.7 + 0.3 * k));
    byHour.glued.forEach((one, k) => ringOn(runBox(one.place - 1, one.place, LANE_TOP[one.lane]), RED, 2.3 + 0.3 * k, 3.1 + 0.3 * k));
  }
  // By pause: the minutes over the pause as they turn green, and at last the minutes that no pause tells apart.
  if (beat.kind === 'pause') {
    overPause.forEach((one, k) => ringOn(gapBox(one), GREEN, 0.4 + 0.2 * k, 1.2 + 0.2 * k));
    byPause.glued.forEach((one, k) => ringOn(gapBox(one), GREEN, 3.6 + 0.2 * k, 4.2 + 0.2 * k));
  }
  // The results: the conversations that come out whole, by clock hour as its line comes, then by pause.
  if (beat.kind === 'totals') {
    wholeSessions(trace, 'byHour').forEach((one, k) => ringOn(runBox(one.first, one.last, LANE_TOP[one.lane]), RED, 0.8 + 0.2 * k, 1.6 + 0.2 * k));
    wholeSessions(trace, 'byPause').forEach((one, k) => ringOn(runBox(one.first, one.last, LANE_TOP[one.lane]), GREEN, 1.7 + 0.2 * k, 2.5 + 0.2 * k));
  }
  // The practice: New chat where it parts two conversations that by pause share a session, once the line it starts is whole.
  if (beat.kind === 'practice') {
    byPause.glued.filter((one) => trace.lanes[one.lane].pressed.includes(one.place))
      .forEach((one, k) => ringOn(wordBox(boxX(one.place) + BOX_W / 2, LANE_TOP[one.lane] + HOUR_DY - 5, 'New chat'), AMBER, 2.5 + 0.2 * k, 3.3 + 0.2 * k));
  }
  const motion = { rings,
    // Each box drops into its row as it comes; each session line grows from its first box to its last.
    boxes: Array.from({ length: count }, (_, i) => into('messages', 0.4 + 3.2 * i / count, LAND)),
    hour: Array.from({ length: trace.shipped.sessions }, (_, k) => into('hour', 0.5 + 2.6 * k / trace.shipped.sessions, GROW)),
    pause: Array.from({ length: trace.ruled.sessions }, (_, k) => into('pause', 1.2 + 2.0 * k / trace.ruled.sessions, GROW)),
    button: Array.from({ length: trace.practice.sessions }, (_, k) => into('practice', 1.2 + 1.8 * k / trace.practice.sessions, GROW)),
    lines: { gaps: into('gaps', 0.4, 0.6), hourMarks: into('hourWrong', 0.4, 0.5), hourNote: into('hourWrong', 1.4, 0.5), pauseNote: into('pause', 3.4, 0.5),
      shippedLine: into('totals', 0.5, 0.5), ruleLine: into('totals', 1.4, 0.5), pressed: into('practice', 0.4, 0.5), practiceLine: into('practice', 3.2, 0.5) } };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    // How many messages are shown so far, counted through the users in order.
    boxes: state('messages', 0.4, 3.2) * count,
    gaps: state('gaps', 0.4, 0.6),
    // How many sessions of each way are drawn so far, counted through the users in order.
    hourSpans: state('hour', 0.5, 2.6) * trace.shipped.sessions,
    hourMarks: state('hourWrong', 0.4, 0.5),
    hourNote: state('hourWrong', 1.4, 0.5),
    pauseGaps: state('pause', 0.4, 0.5),
    pauseSpans: state('pause', 1.2, 2.0) * trace.ruled.sessions,
    pauseNote: state('pause', 3.4, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    pressed: state('practice', 0.4, 0.5),
    buttonSpans: state('practice', 1.2, 1.8) * trace.practice.sessions,
    practiceLine: state('practice', 3.2, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
export const TINTS = ['#8696b8', '#b78cff', '#5fd4d0', '#d98ec2', '#c7cede'];
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, dim: DIM, green: GREEN, red: RED, amber: AMBER };
const away = (value) => DROP * (1 - ease(value));
// How far each part has come into its place: a scene without motion is at rest, which is how every step ends.
const REST = { rings: [], boxes: [], hour: [], pause: [], button: [], lines: {} };
const got = (list, key) => (list[key] === undefined ? 1 : list[key]);
export const X_NAME = 28, X_FIRST = 150, BOX_W = 54, BOX_H = 22, PITCH = 92, STRIP = 3;
export const LANE_TOP = [110, 236], HOUR_DY = -14, PAUSE_DY = 46, BUTTON_DY = 62;
export const boxX = (place) => X_FIRST + place * PITCH;
export const gapX = (place) => boxX(place) - (PITCH - BOX_W) / 2;

function label(ctx, words, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(words, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const say = (alpha, words, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, words, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  // A session: a line over or under the boxes of its messages, with a short end at each side. While it grows, the
  // line runs from its first box toward its last, and the end at its right side goes with it.
  const bracket = (alpha, first, last, y, color, ends, grown = 1) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const wide = grown === 1 ? boxX(last) + BOX_W - boxX(first) : (boxX(last) + BOX_W - boxX(first)) * ease(grown);
    ctx.fillRect(boxX(first), y, wide, 2);
    ctx.fillRect(boxX(first), ends > 0 ? y : y - 4, 2, 6);
    ctx.fillRect(grown === 1 ? boxX(last) + BOX_W - 2 : Math.max(boxX(first), boxX(first) + wide - 2), ends > 0 ? y : y - 4, 2, 6);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const m = scene.motion || REST;
  const all = trace.conversations;
  const tintOf = new Map();
  for (const lane of trace.lanes) for (const row of lane.messages) if (!tintOf.has(`${lane.user}|${row.conversation}`)) tintOf.set(`${lane.user}|${row.conversation}`, TINTS[tintOf.size % TINTS.length]);
  label(ctx, 'twelve messages of two users: where does one conversation end and the next begin', X_NAME, 30, INK, 13);
  label(ctx, 'a box is a message with its time; its color and the word under it are the conversation that a person put it in', X_NAME, 50, DIM);

  let shown = 0;
  let hourDone = 0;
  let pauseDone = 0;
  let buttonDone = 0;
  const byHour = mistakesOf(trace, 'byHour');
  const byPause = mistakesOf(trace, 'byPause');
  trace.lanes.forEach((lane, index) => {
    const top = LANE_TOP[index];
    label(ctx, lane.user, X_NAME, top + 15, INK);
    label(ctx, 'by clock hour', X_NAME, top + HOUR_DY + 4, RED);
    label(ctx, 'by pause', X_NAME, top + PAUSE_DY + 4, GREEN);
    say(scene.pressed, 'with New chat', X_NAME, top + BUTTON_DY + 4, AMBER);
    lane.messages.forEach((row, place) => {
      const appear = clamp01(scene.boxes - shown);
      const lift = away(got(m.boxes, shown));
      shown += 1;
      if (appear <= 0) return;
      const tint = tintOf.get(`${lane.user}|${row.conversation}`);
      // A box drops into its row with its time and the word under it.
      ctx.globalAlpha = appear;
      ctx.fillStyle = BAND;
      ctx.fillRect(boxX(place), top - lift, BOX_W, BOX_H);
      ctx.fillStyle = tint;
      ctx.fillRect(boxX(place), top + BOX_H - STRIP - lift, BOX_W, STRIP);
      label(ctx, row.time, boxX(place) + BOX_W / 2, top + 14 - lift, INK, 9.5, 'center');
      label(ctx, row.conversation, boxX(place) + BOX_W / 2, top + 36 - lift, tint, 9.5, 'center');
      ctx.globalAlpha = 1;
      // The minutes since the message before, dropping in; green once the rule looks at them, where they are over the pause.
      if (row.gap !== null) say(scene.gaps, String(row.gap), gapX(place), top + 14 - away(got(m.lines, 'gaps')), scene.pauseGaps > 0 && row.gap > trace.pause ? GREEN : DIM, 9.5, 'center');
    });
    for (const [first, last] of lane.byHour) { bracket(clamp01(scene.hourSpans - hourDone), first, last, top + HOUR_DY, RED, 1, got(m.hour, hourDone)); hourDone += 1; }
    for (const [first, last] of lane.byPause) { bracket(clamp01(scene.pauseSpans - pauseDone), first, last, top + PAUSE_DY, GREEN, -1, got(m.pause, pauseDone)); pauseDone += 1; }
    for (const [first, last] of lane.byButton) { bracket(clamp01(scene.buttonSpans - buttonDone), first, last, top + BUTTON_DY, AMBER, -1, got(m.button, buttonDone)); buttonDone += 1; }
    // The full hour that cuts a conversation, dropping in over the place where it falls; New chat drops in the same way.
    for (const one of byHour.cut) if (one.lane === index) say(scene.hourMarks, `${lane.messages[one.place].time.slice(0, 2)}:00`, gapX(one.place), top + HOUR_DY - 5 - away(got(m.lines, 'hourMarks')), RED, 9.5, 'center');
    for (const place of lane.pressed) say(scene.pressed, 'New chat', boxX(place) + BOX_W / 2, top + HOUR_DY - 5 - away(got(m.lines, 'pressed')), AMBER, 9.5, 'center');
  });

  const gluedByHour = listOf(byHour.glued.flatMap((one) => one.conversations));
  const gluedByPause = byPause.glued[0];
  // The two notes and the three results, each rising into place.
  say(scene.hourNote, `by clock hour: ${listOf(byHour.cut.map((one) => one.conversation))} are cut at the full hour, and ${gluedByHour} are one session`, X_NAME, 330 + away(got(m.lines, 'hourNote')), RED);
  say(scene.pauseNote, `by pause: a gap of over ${trace.pause} minutes ends a session; ${listOf(gluedByPause.conversations)} are ${gluedByPause.gap} minutes apart and stay one session`, X_NAME, 348 + away(got(m.lines, 'pauseNote')), GREEN);
  say(scene.shippedLine, `as shipped, by clock hour: ${trace.shipped.sessions} sessions, with ${trace.shipped.whole} of ${all} conversations whole`, X_NAME, 386 + away(got(m.lines, 'shippedLine')), RED);
  say(scene.ruleLine, `by pause: ${trace.ruled.sessions} sessions, with ${trace.ruled.whole} of ${all} conversations whole`, X_NAME, 404 + away(got(m.lines, 'ruleLine')), GREEN);
  say(scene.practiceLine, `practice: New chat starts a session too: ${trace.practice.sessions} sessions, with ${trace.practice.whole} of ${all} conversations whole`, X_NAME, 422 + away(got(m.lines, 'practiceLine')), AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = RED; ctx.fillRect(x, 446, 18, 2);
  label(ctx, 'a session by clock hour', x + 26, 451);
  x += 212;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 446, 18, 2);
  label(ctx, 'a session by pause', x + 26, 451);
  x += 180;
  label(ctx, 'between two messages: the minutes that passed', x, 451);
  ctx.globalAlpha = 1;

  // The rings, last: each closes in on its box from CLOSE_IN px out, then fades once it has made its point.
  ctx.lineWidth = 1.5;
  for (const item of m.rings) {
    const out = CLOSE_IN * (1 - ease(item.close));
    const [rx, ry, rw, rh] = item.box;
    ctx.globalAlpha = 1 - item.gone;
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
