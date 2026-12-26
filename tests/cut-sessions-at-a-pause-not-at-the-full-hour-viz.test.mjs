// The lesson animation must replay the real sessions: its trace is compared
// with the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, gap, ordered, byHour, byPause, whole, mistakesOf, boxX, gapX,
  TINTS, X_NAME, X_FIRST, BOX_W, BOX_H, PITCH, STRIP, LANE_TOP, HOUR_DY, PAUSE_DY, BUTTON_DY, W, H } from '../scenarios/cut-sessions-at-a-pause-not-at-the-full-hour/visuals/pauseSessionsModel.js';

const at = (relative) => new URL(`../scenarios/cut-sessions-at-a-pause-not-at-the-full-hour/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('messages.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const MESSAGES = data.messages;
const PAUSE = data.pause;
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const GAPS = [[7, 6, 3, 236, 7, 12, 7], [3, 379, 4]];
const BY_HOUR = [[[0, 1], [2, 3], [4, 7]], [[0, 0], [1, 1], [2, 3]]];
const BY_PAUSE = [[[0, 3], [4, 7]], [[0, 1], [2, 3]]];
const BY_BUTTON = [[[0, 3], [4, 5], [6, 7]], [[0, 1], [2, 3]]];
const WORDS = [['refund', 'refund', 'refund', 'refund', 'login', 'login', 'invoice', 'invoice'], ['export', 'export', 'quota', 'quota']];
const TIMES = [['09:50', '09:57', '10:03', '10:06', '14:02', '14:09', '14:21', '14:28'], ['09:58', '10:01', '16:20', '16:24']];
// A time as whole minutes, another way: its five numbers handed to the calendar of the platform.
const minuteOf = (when) => { const [year, month, day, hour, minute] = when.split(/[-T:]/).map(Number); return Date.UTC(year, month - 1, day, hour, minute) / 60000; };
// The sessions another way: the messages of each user in the order of their minutes, cut at the places where a session starts.
function sessionsAnotherWay(messages, starts) {
  const users = [...new Set(messages.map((message) => message[0]))].sort();
  const out = [];
  for (const user of users) {
    const mine = messages.filter((message) => message[0] === user).map((message, index) => [minuteOf(message[1]), index, message]).sort((one, other) => one[0] - other[0] || one[1] - other[1]).map(([, , message]) => message);
    let open = null;
    mine.forEach((message, place) => {
      if (place === 0 || starts(mine[place - 1], message)) { open = []; out.push(open); }
      open.push(message);
    });
  }
  return out;
}
const byPauseAnotherWay = (messages, pause, button = false) => sessionsAnotherWay(messages, (one, other) => minuteOf(other[1]) - minuteOf(one[1]) > pause || (button && other[3] === 'new'));
const byHourAnotherWay = (messages) => sessionsAnotherWay(messages, (one, other) => Math.floor(minuteOf(one[1]) / 60) !== Math.floor(minuteOf(other[1]) / 60));
const wholeAnotherWay = (sessions, messages) => {
  const keys = [...new Set(messages.map((message) => `${message[0]}|${message[2]}`))];
  const text = (list) => JSON.stringify(list.map((message) => message.slice(0, 3)).sort());
  return [keys.filter((key) => sessions.some((session) => text(session) === text(messages.filter((message) => `${message[0]}|${message[2]}` === key)))).length, keys.length];
};
// A seeded log: three users, messages some minutes or some hours apart, over two days, in a mixed order.
function logOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const two = (value) => String(value).padStart(2, '0');
  const out = [];
  for (const user of ['ana', 'ben', 'cy']) {
    let minute = next(600);
    let topic = 0;
    for (let index = 0; index < count; index += 1) {
      const far = next(4) === 0;
      minute += far ? 20 + next(200) : 1 + next(12);
      if (far) topic += 1;
      out.push([user, `2026-03-0${2 + Math.floor(minute / 1440)}T${two(Math.floor(minute / 60) % 24)}:${two(minute % 60)}`, `topic${topic}`, next(5) === 0 ? 'new' : '']);
    }
  }
  return out.map((message, index) => [next(1000), index, message]).sort((one, other) => one[0] - other[0] || one[1] - other[1]).map(([, , message]) => message);
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The parts of the picture, for each of the two rows of boxes.
const placeOf = (x) => (x - X_FIRST) / PITCH;
const boxesOf = (picture, lane) => picture.rects.filter((rect) => rect.w === BOX_W && rect.h === BOX_H && rect.y === LANE_TOP[lane] && rect.color === BAND).map((rect) => placeOf(rect.x)).sort((one, other) => one - other);
const stripsOf = (picture, lane) => picture.rects.filter((rect) => rect.w === BOX_W && rect.h === STRIP && rect.y === LANE_TOP[lane] + BOX_H - STRIP).sort((one, other) => one.x - other.x).map((rect) => rect.color);
const textsOf = (picture, lane, dy) => picture.written.filter((entry) => near(entry.y, LANE_TOP[lane] + dy) && entry.align === 'center').sort((one, other) => one.x - other.x);
const timesOf = (picture, lane) => textsOf(picture, lane, 14).filter((entry) => entry.text.includes(':')).map((entry) => [placeOf(entry.x - BOX_W / 2), entry.text, entry.color]);
const gapsOf = (picture, lane) => textsOf(picture, lane, 14).filter((entry) => !entry.text.includes(':')).map((entry) => [placeOf(entry.x + (PITCH - BOX_W) / 2), Number(entry.text), entry.color]);
const wordsOf = (picture, lane) => textsOf(picture, lane, 36).map((entry) => [placeOf(entry.x - BOX_W / 2), entry.text, entry.color]);
// The sessions of one row and one color: each as its first and its last place.
const spansOf = (picture, lane, dy, color) => picture.rects.filter((rect) => rect.h === 2 && rect.y === LANE_TOP[lane] + dy && rect.color === color).sort((one, other) => one.x - other.x).map((rect) => [placeOf(rect.x), placeOf(rect.x + rect.w - BOX_W)]);
const marksOf = (picture, lane, color) => textsOf(picture, lane, HOUR_DY - 5).filter((entry) => entry.color === color).map((entry) => [entry.text, entry.x]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([gap('2026-03-02T09:50', '2026-03-02T09:57'), gap('2026-03-02T23:55', '2026-03-03T00:05'), gap('2026-02-28T23:00', '2026-03-01T01:00'), gap('2026-03-02T09:57', '2026-03-02T09:50'), gap('2026-03-29T00:30', '2026-03-29T04:30')], [7, 10, 120, -7, 240],
    'also over midnight, over the end of a month, and over a night in which the clocks of some zones change');
  assert.deepEqual([byHour(MESSAGES).length, byPause(MESSAGES, PAUSE).length, whole(byHour(MESSAGES), MESSAGES), whole(byPause(MESSAGES, PAUSE), MESSAGES), byPause(data.practice, PAUSE, true).length, whole(byPause(data.practice, PAUSE, true), data.practice), byPause(data.practice, PAUSE).length],
    [6, 4, [1, 5], [3, 5], 5, [5, 5], 4]);
  const close = [['ana', '2026-03-02T09:00', 'c'], ['ana', '2026-03-02T09:30', 'c'], ['ana', '2026-03-02T10:01', 'c']];
  assert.deepEqual([byPause(close, 30).map((session) => session.length), byPause(close, 29).map((session) => session.length), byHour(close).map((session) => session.length)], [[2, 1], [1, 1, 1], [2, 1]], 'a gap of exactly the pause is not over it');
  for (const log of [MESSAGES, [...MESSAGES].reverse(), data.practice, logOf(3, 30), logOf(4, 40), logOf(5, 25), []]) {
    assert.deepEqual(ordered(log), sessionsAnotherWay(log, () => false).flat(), 'by user, and by time for each user');
    assert.deepEqual(byHour(log), byHourAnotherWay(log));
    for (const pause of [0, 5, 12, 30, 240]) {
      assert.deepEqual(byPause(log, pause), byPauseAnotherWay(log, pause));
      if (log.length && log[0].length === 4) assert.deepEqual(byPause(log, pause, true), byPauseAnotherWay(log, pause, true));
      assert.deepEqual(whole(byPause(log, pause), log), wholeAnotherWay(byPause(log, pause), log));
    }
    assert.deepEqual(whole(byHour(log), log), wholeAnotherWay(byHour(log), log));
    for (let index = 1; index < log.length; index += 7) assert.equal(gap(log[index - 1][1], log[index][1]), minuteOf(log[index][1]) - minuteOf(log[index - 1][1]));
  }
  assert.deepEqual([mistakesOf(trace, 'byHour').cut.map((one) => [one.conversation, one.lane, one.place]), mistakesOf(trace, 'byHour').glued.map((one) => one.conversations), mistakesOf(trace, 'byPause').cut, mistakesOf(trace, 'byPause').glued.map((one) => [one.conversations, one.gap]), mistakesOf(trace, 'byButton')],
    [[['refund', 0, 2], ['export', 1, 1]], [['login', 'invoice']], [], [[['login', 'invoice'], 12]], { cut: [], glued: [] }]);
  assert.deepEqual([MESSAGES.length, MESSAGES[0], MESSAGES[11], data.practice.filter((message) => message[3] === 'new').map((message) => message[1].slice(11)), PAUSE], [12, ['ana', '2026-03-02T09:50', 'refund'], ['ben', '2026-03-02T16:24', 'quota'], ['09:50', '14:21', '16:20'], 30], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['messages', 'gaps', 'hour', 'hourWrong', 'pause', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 messages of 2 users. A person who read them put them into 5 conversations', 'Inside a conversation it is 7 minutes at most here, and between two conversations 236, 12 and 379',
    'As shipped, a session is one user in one clock hour: 6 sessions', 'The full hour falls inside refund and export and cuts them in two, and login and invoice share one session. Whole conversations: 1 of 5',
    'By pause, a session ends where the gap is over 30 minutes: 4 sessions, and whole conversations: 3 of 5. Login and invoice are 12 minutes apart, so no pause tells them apart',
    'Whole conversations: 1 of 5 by clock hour, and 3 of 5 by pause', 'the log also says where the user pressed New chat. With that there are 5 sessions, and whole conversations: 5 of 5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 messages; a pause of over 30 minutes starts a new session', 'ana   09:57  refund        ana 1          ana 1', 'ana   10:03  refund        ana 2          ana 1', 'ben   10:01  export        ben 2          ben 1',
    'as shipped, by clock hour: 6 sessions, with 1 of 5 conversations whole', 'by pause: 4 sessions, with 3 of 5 conversations whole', 'login and invoice are 12 minutes apart: no pause tells them apart']) assert.ok(output.includes(printed), printed);
  for (const printed of ['12 messages; New chat or a pause of over 30 minutes starts a session', 'ana   14:21  invoice       new       ana 3', 'ana   14:09  login                   ana 2', '5 sessions, with 5 of 5 conversations whole']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every message is a box with its time, the color and the word of its conversation, and the minutes since the message before', () => {
  const start = drawn(endOf('messages'));
  [0, 1].forEach((lane) => {
    assert.deepEqual(boxesOf(start, lane), TIMES[lane].map((time, place) => place), `the boxes of row ${lane}`);
    assert.deepEqual(timesOf(start, lane), TIMES[lane].map((time, place) => [place, time, INK]));
    const colors = stripsOf(start, lane);
    assert.deepEqual(wordsOf(start, lane), WORDS[lane].map((word, place) => [place, word, colors[place]]), 'the word under a box has the color of its box');
    WORDS[lane].forEach((word, place) => WORDS[lane].forEach((other, there) => assert.equal(colors[place] === colors[there], word === other, `${word} and ${other}`)));
    assert.ok(colors.every((color) => TINTS.includes(color) && ![GREEN, AMBER, RED].includes(color)));
    assert.deepEqual(gapsOf(start, lane), [], 'no minutes yet');
    assert.ok(start.written.some((entry) => entry.text === trace.lanes[lane].user && entry.x === X_NAME && near(entry.y, LANE_TOP[lane] + 15) && entry.color === INK));
  });
  assert.equal(new Set([...stripsOf(start, 0), ...stripsOf(start, 1)]).size, 5, 'five conversations, five colors');
  const timed = drawn(endOf('gaps'));
  [0, 1].forEach((lane) => assert.deepEqual(gapsOf(timed, lane), GAPS[lane].map((minutes, index) => [index + 1, minutes, DIM]), 'between two boxes: the minutes from the left one to the right one'));
  assert.ok(boxX(0) === X_FIRST && boxX(1) - boxX(0) === PITCH && PITCH - BOX_W >= 30 && boxX(7) + BOX_W < W - 20 && near(gapX(1), (boxX(0) + BOX_W + boxX(1)) / 2) && LANE_TOP[1] + HOUR_DY - 14 > LANE_TOP[0] + BUTTON_DY + 4 && LANE_TOP[1] + BUTTON_DY + 8 < 320 && X_FIRST > X_NAME + 110,
    'the boxes have room for a number between them, and the two rows do not touch');
});

test('by clock hour the red lines are six sessions: they cut refund and export at the full hour, and they hold login and invoice together', () => {
  const end = drawn(timeline.duration);
  [0, 1].forEach((lane) => {
    assert.deepEqual(spansOf(end, lane, HOUR_DY, RED), BY_HOUR[lane]);
    assert.ok(end.written.some((entry) => entry.text === 'by clock hour' && entry.x === X_NAME && near(entry.y, LANE_TOP[lane] + HOUR_DY + 4) && entry.color === RED));
  });
  assert.deepEqual([marksOf(end, 0, RED), marksOf(end, 1, RED)], [[['10:00', gapX(2)]], [['10:00', gapX(1)]]], 'the full hour stands over the place where it cuts a conversation');
  // A red mark stands between two boxes of one conversation that are in two sessions.
  [[0, 2], [1, 1]].forEach(([lane, place]) => {
    const session = (index) => BY_HOUR[lane].findIndex(([first, last]) => index >= first && index <= last);
    assert.ok(WORDS[lane][place - 1] === WORDS[lane][place] && session(place - 1) !== session(place) && TIMES[lane][place - 1].slice(0, 2) !== TIMES[lane][place].slice(0, 2));
  });
  assert.deepEqual([spansOf(end, 0, HOUR_DY, RED).length + spansOf(end, 1, HOUR_DY, RED).length, trace.shipped.sessions], [6, 6], 'as many lines as the summary counts');
  assert.ok(end.written.some((entry) => entry.text === 'by clock hour: refund and export are cut at the full hour, and login and invoice are one session' && entry.color === RED && entry.x === X_NAME));
});

test('by pause the green lines end where the gap is over thirty minutes, and with New chat the amber lines part login and invoice', () => {
  const end = drawn(timeline.duration);
  [0, 1].forEach((lane) => {
    assert.deepEqual(spansOf(end, lane, PAUSE_DY, GREEN), BY_PAUSE[lane]);
    assert.deepEqual(spansOf(end, lane, BUTTON_DY, AMBER), BY_BUTTON[lane]);
    assert.deepEqual(gapsOf(end, lane), GAPS[lane].map((minutes, index) => [index + 1, minutes, minutes > 30 ? GREEN : DIM]), 'the minutes that are over the pause are green');
    // A green line begins at the first box or after a green number, and holds no green number inside.
    const starts = spansOf(end, lane, PAUSE_DY, GREEN).map(([first]) => first);
    GAPS[lane].forEach((minutes, index) => assert.equal(starts.includes(index + 1), minutes > PAUSE, `a session starts at place ${index + 1} of row ${lane}`));
    assert.ok(end.written.some((entry) => entry.text === 'by pause' && entry.x === X_NAME && near(entry.y, LANE_TOP[lane] + PAUSE_DY + 4) && entry.color === GREEN));
    assert.ok(end.written.some((entry) => entry.text === 'with New chat' && entry.x === X_NAME && near(entry.y, LANE_TOP[lane] + BUTTON_DY + 4) && entry.color === AMBER));
  });
  assert.deepEqual([marksOf(end, 0, AMBER), marksOf(end, 1, AMBER)], [[['New chat', boxX(0) + BOX_W / 2], ['New chat', boxX(6) + BOX_W / 2]], [['New chat', boxX(2) + BOX_W / 2]]], 'New chat stands over the messages that began with it');
  // An amber line begins at the first box, after a green number, or at a box with New chat.
  [[0, [0, 6]], [1, [2]]].forEach(([lane, pressed]) => {
    const starts = spansOf(end, lane, BUTTON_DY, AMBER).map(([first]) => first);
    TIMES[lane].forEach((time, place) => assert.equal(starts.includes(place), place === 0 || GAPS[lane][place - 1] > PAUSE || pressed.includes(place), `${time} of row ${lane}`));
  });
  assert.ok(end.written.some((entry) => entry.text === 'by pause: a gap of over 30 minutes ends a session; login and invoice are 12 minutes apart and stay one session' && entry.color === GREEN && entry.x === X_NAME));
  assert.deepEqual([spansOf(end, 0, PAUSE_DY, GREEN).length + spansOf(end, 1, PAUSE_DY, GREEN).length, spansOf(end, 0, BUTTON_DY, AMBER).length + spansOf(end, 1, BUTTON_DY, AMBER).length, trace.ruled.sessions, trace.practice.sessions], [4, 5, 4, 5]);
});

test('the steps come in order: the messages, the minutes, the sessions by clock hour, the sessions by pause, and then the practice', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.gaps > 0) assert.ok(near(now.boxes, 12), where);
    if (now.hourSpans > 0) assert.equal(now.gaps, 1, where);
    if (now.hourMarks > 0) assert.ok(near(now.hourSpans, 6), where);
    if (now.hourNote > 0) assert.equal(now.hourMarks, 1, where);
    if (now.pauseGaps > 0) assert.equal(now.hourNote, 1, where);
    if (now.pauseSpans > 0) assert.equal(now.pauseGaps, 1, where);
    if (now.pauseNote > 0) assert.ok(near(now.pauseSpans, 4), where);
    if (now.shippedLine > 0) assert.equal(now.pauseNote, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.pressed > 0) assert.equal(now.ruleLine, 1, where);
    if (now.buttonSpans > 0) assert.equal(now.pressed, 1, where);
    if (now.practiceLine > 0) assert.ok(near(now.buttonSpans, 5), where);
  }
  const coming = drawn(beatOf('messages').start + 0.4 + 1.4);
  assert.deepEqual([boxesOf(coming, 0), boxesOf(coming, 1)], [[0, 1, 2, 3, 4, 5], []], 'the boxes come in one by one, the first user first');
  const hours = drawn(endOf('hour'));
  assert.deepEqual([spansOf(hours, 0, HOUR_DY, RED).length + spansOf(hours, 1, HOUR_DY, RED).length, spansOf(hours, 0, PAUSE_DY, GREEN).length, marksOf(hours, 0, RED).length, hours.written.filter((entry) => entry.y > 320 && entry.y < 430).length], [6, 0, 0, 0]);
  const wrong = drawn(endOf('hourWrong'));
  assert.deepEqual([marksOf(wrong, 0, RED).length + marksOf(wrong, 1, RED).length, gapsOf(wrong, 0).every(([, , color]) => color === DIM), wrong.written.filter((entry) => entry.y > 320 && entry.y < 430).map((entry) => entry.color)], [2, true, [RED]]);
  const paused = drawn(endOf('pause'));
  assert.deepEqual([spansOf(paused, 0, PAUSE_DY, GREEN).length + spansOf(paused, 1, PAUSE_DY, GREEN).length, spansOf(paused, 0, BUTTON_DY, AMBER).length, marksOf(paused, 0, AMBER).length, paused.written.filter((entry) => entry.y > 320 && entry.y < 430).map((entry) => entry.color), paused.written.some((entry) => entry.text === 'with New chat')],
    [4, 0, 0, [RED, GREEN], false]);
  const totals = drawn(endOf('totals'));
  assert.deepEqual([totals.written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color), spansOf(totals, 0, BUTTON_DY, AMBER).length], [[RED, GREEN], 0]);
});

test('the final scene holds both rows, the three kinds of lines, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.boxes, end.gaps, end.hourSpans, end.hourMarks, end.hourNote, end.pauseGaps, end.pauseSpans, end.pauseNote, end.shippedLine, end.ruleLine, end.pressed, end.buttonSpans, end.practiceLine], [12, 1, 6, 1, 1, 1, 4, 1, 1, 1, 1, 5, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.boxes, now.gaps, now.hourSpans, now.hourMarks, now.hourNote, now.pauseGaps, now.pauseSpans, now.pauseNote, now.shippedLine, now.ruleLine, now.pressed, now.buttonSpans, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve messages of two users: where does one conversation end and the next begin', 'a box is a message with its time; its color and the word under it are the conversation that a person put it in',
    'as shipped, by clock hour: 6 sessions, with 1 of 5 conversations whole', 'by pause: 4 sessions, with 3 of 5 conversations whole', 'practice: New chat starts a session too: 5 sessions, with 5 of 5 conversations whole',
    'a session by clock hour', 'a session by pause', 'between two messages: the minutes that passed']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  const key = drawn(timeline.duration);
  assert.deepEqual(key.rects.filter((rect) => rect.y === 446).map((rect) => [rect.color, rect.w, rect.h]), [[RED, 18, 2], [GREEN, 18, 2]], 'the key has a line for each of the two ways');
  assert.deepEqual(JSON.stringify([drawn(timeline.duration).written, drawn(timeline.duration).rects]), JSON.stringify([drawn(timeline.duration + 60).written, drawn(timeline.duration + 60).rects]), 'the still picture is the frame the animation rests on');
});
