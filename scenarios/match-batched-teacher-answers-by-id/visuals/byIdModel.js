// The lesson's animation, without a DOM: the same batches, teacher,
// as_shipped, read, and by_the_rule as solution.py (and both versions of
// read of the practice variation), run on the same twelve tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// batches: the items in lists of `size`, the last one shorter when they do not divide.
export function batches(items, size) {
  const out = [];
  for (let start = 0; start < items.length; start += size) out.push(items.slice(start, start + size));
  return out;
}

// The stand-in teacher of the worked example: its reply to one call, as lines. It answers from a table, leaves
// one ticket out of one call, and begins one call with a line that is no answer.
export function teacher(data, batch, call, withIds) {
  let lines = [];
  for (const [name] of batch) {
    if (data.skips[String(call)] === name) continue;
    lines.push(withIds ? `${name}: ${data.says[name]}` : data.says[name]);
  }
  if (String(call) in data.preface) lines = [data.preface[String(call)], ...lines];
  return lines;
}
// The stand-in teacher of the practice variation: in one call it writes one ticket twice, with two labels.
export function teacherTwice(practice, batch, call) {
  const lines = [];
  for (const [name] of batch) {
    const twice = practice.twice[String(call)];
    if (twice && twice[0] === name) lines.push(`${name}: ${twice[1]}`);
    lines.push(`${name}: ${practice.says[name]}`);
  }
  return lines;
}

// One line of a reply in three parts, as partition(": ") gives them: before the first colon and space, and after.
const parted = (line) => { const at = line.indexOf(': '); return at < 0 ? [line, ''] : [line.slice(0, at), line.slice(at + 2)]; };

// as_shipped: the lines of a reply are taken in order, one for each ticket of the call.
export function asShipped(tickets, size, ask) {
  const labels = {}, calls = [];
  batches(tickets, size).forEach((batch, call) => {
    const lines = ask(batch, call, false);
    calls.push({ asked: batch.map(([name]) => name), lines });
    batch.slice(0, lines.length).forEach(([name], place) => { labels[name] = lines[place]; });
  });
  return { labels, calls };
}

// read: the labels of one reply, by id. A line counts when its id is one of the call, has no label yet, and its
// label is one of the labels.
export function read(batch, lines, allowed) {
  const names = batch.map(([name]) => name), found = {};
  let strays = 0;
  for (const line of lines) {
    const [name, label] = parted(line);
    if (names.includes(name) && !(name in found) && allowed.includes(label)) found[name] = label;
    else strays += 1;
  }
  return [found, strays];
}
// The answer of the practice variation: an id that comes with two different labels gets none.
export function readAnswer(batch, lines, allowed) {
  const names = batch.map(([name]) => name), found = {}, dropped = [];
  let strays = 0;
  for (const line of lines) {
    const [name, label] = parted(line);
    if (!names.includes(name) || !allowed.includes(label) || dropped.includes(name)) strays += 1;
    else if (!(name in found)) found[name] = label;
    else if (found[name] !== label) { delete found[name]; dropped.push(name); strays += 2; } else strays += 1;
  }
  return [found, strays];
}

// by_the_rule: take every label by its id, and ask again for the tickets that got none, at most `rounds` times.
export function byTheRule(tickets, size, rounds, allowed, ask, reader = read) {
  const labels = {}, counts = { calls: 0, asked: 0, strays: 0 }, calls = [];
  let waiting = [...tickets];
  for (let round = 0; round < rounds; round += 1) {
    const missing = [];
    for (const batch of batches(waiting, size)) {
      const lines = ask(batch, counts.calls, true);
      calls.push({ asked: batch.map(([name]) => name), lines });
      const [found, strays] = reader(batch, lines, allowed);
      counts.calls += 1;
      counts.asked += batch.length;
      counts.strays += strays;
      Object.assign(labels, found);
      for (const ticket of batch) if (!(ticket[0] in found)) missing.push(ticket);
    }
    waiting = missing;
    if (!waiting.length) break;
  }
  return { labels, counts, calls, waiting: waiting.map(([name]) => name) };
}

// wrong: how many labels are not what the teacher said about that ticket.
export const wrong = (labels, says) => Object.entries(labels).filter(([name, label]) => label !== says[name]).length;

export function buildTrace(data) {
  const { size, rounds, labels, tickets, says, practice } = data;
  const shipped = asShipped(tickets, size, (batch, call, withIds) => teacher(data, batch, call, withIds));
  const ruled = byTheRule(tickets, size, rounds, labels, (batch, call, withIds) => teacher(data, batch, call, withIds));
  const side = (part, table) => ({ calls: part.calls, labels: part.labels, wrong: wrong(part.labels, table), counts: part.counts, waiting: part.waiting });
  const twice = (reader) => side(byTheRule(practice.tickets, size, rounds, labels, (batch, call) => teacherTwice(practice, batch, call), reader), practice.says);
  return { size, labels, tickets, says, shipped: { calls: shipped.calls, labels: shipped.labels, wrong: wrong(shipped.labels, says) }, ruled: side(ruled, says),
    practice: { tickets: practice.tickets, says: practice.says, shipped: twice(read), answer: twice(readAnswer) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, three calls read by position, the same calls read by
// id, the ticket that is asked again, and the practice variation.
const DURATION = { start: 4.0, first: 3.4, second: 4.4, third: 4.4, ids: 4.6, again: 4.4, practice: 4.4 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const listed = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// One call read by position: for every ticket what it got, and the tickets whose label is not what the teacher
// said, the ones that got none, and the ones that are right though a label before them in the call is not.
export function byPosition(call, says) {
  const rows = call.asked.map((name, place) => ({ name, says: says[name], got: place < call.lines.length ? call.lines[place] : null }));
  const off = rows.findIndex((row) => row.got !== row.says);
  return { rows, wrong: rows.filter((row) => row.got !== null && row.got !== row.says).map((row) => row.name), none: rows.filter((row) => row.got === null).map((row) => row.name),
    lucky: off < 0 ? [] : rows.slice(off).filter((row) => row.got === row.says).map((row) => row.name) };
}
export function toldByPosition(call, number, says) {
  const { wrong: off, none, lucky } = byPosition(call, says);
  const head = `Call ${number}: ${several(call.lines.length, 'line', 'lines')} for ${several(call.asked.length, 'ticket', 'tickets')}.`;
  if (!off.length && !none.length) return `${head} Read in order, every label lands on its own ticket.`;
  const why = call.lines.length < call.asked.length ? ' The reply does not say which ticket it left out.' : (call.lines.length > call.asked.length ? ' The reply does not say which line is no answer.' : '');
  const moved = off.length ? `${listed(off)} ${off.length === 1 ? 'gets a line that was not written for it' : 'get a line that was not written for them'}` : '';
  const left = none.length ? `${listed(none)} ${none.length === 1 ? 'gets' : 'get'} none` : '';
  return `${head}${why} ${[moved, left].filter(Boolean).join(', and ')}.${lucky.length ? ` ${listed(lucky)} ${lucky.length === 1 ? 'is' : 'are'} right only by luck.` : ''}`;
}
// The calls of the rule in two parts: those of the first round, and the ones that ask again. And the id that the
// practice reply gives two labels, with the two lines.
export function parts(trace) {
  const first = Math.ceil(trace.tickets.length / trace.size);
  const missing = trace.ruled.calls.slice(0, first).flatMap((call) => call.asked.filter((name) => !call.lines.some((line) => line.startsWith(`${name}: `))));
  const lines = trace.practice.shipped.calls.length ? trace.practice.shipped.calls[0].lines : [];
  const pair = lines.map((line, place) => [line, lines.findIndex((other, at) => at > place && other.split(': ')[0] === line.split(': ')[0] && other !== line)]).find(([, at]) => at >= 0);
  const again = trace.ruled.calls.slice(first);
  return { first, missing, again, names: [...new Set(again.flatMap((call) => call.asked))], twice: pair ? [pair[0], lines[pair[1]]] : null };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, size, says, shipped, ruled, practice } = trace;
  const { first, missing, again, twice } = parts(trace);
  const count = tickets.length;
  const call = (place) => (place < shipped.calls.length ? toldByPosition(shipped.calls[place], place + 1, says) : `There is no call ${place + 1}.`);
  push('start', `Orbit asks its teacher about ${several(count, 'ticket', 'tickets')}, ${size} in a call, and wants one line for each. Beside every ticket stands what the teacher says about it.`);
  push('first', call(0));
  push('second', call(1));
  push('third', call(2));
  push('ids', `With the rule every line carries the id of its ticket, and a label is taken by that id. ${missing.length ? `${listed(missing)} ${missing.length === 1 ? 'has' : 'have'} no line, and nothing is guessed for ${missing.length === 1 ? 'it' : 'them'}` : 'Every ticket has its line'}.`);
  push('again', `${ruled.counts.strays ? `${several(ruled.counts.strays, 'line', 'lines')} without an id of the call ${ruled.counts.strays === 1 ? 'is' : 'are'} left out. ` : ''}${again.length ? `${several(again.length, 'more call asks', 'more calls ask')} again for what is missing. ` : ''}${Object.keys(ruled.labels).length} of ${count} tickets have a label, and ${ruled.wrong} ${ruled.wrong === 1 ? 'is' : 'are'} not what the teacher said.${ruled.waiting.length ? ` ${listed(ruled.waiting)} ${ruled.waiting.length === 1 ? 'is' : 'are'} given back without a label.` : ''}`);
  push('practice', twice
    ? `Practice variation: one reply says ${twice[0]}, and then ${twice[1]}. As the practice file is written, the first line is taken: ${practice.shipped.wrong} wrong. The answer takes neither and asks again: ${practice.answer.wrong} wrong.`
    : 'Practice variation: no reply here says two things about one ticket, and both versions read the same.');
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Each part comes into its place: a text rises DROP px into it as it fades in (a heading drops into it), and a ring
// closes on what a step points at from CLOSE_IN px out, then fades. Every part is in its place, and every ring gone,
// before its step ends, so that each step ends on the picture at rest.
export const DROP = 8, CLOSE_IN = 6;
const RING_CLOSE = 0.3, RING_FADE = 0.4, COME = 0.4;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// Three calls stand side by side, read by position in the upper block and by id in the lower one. In a block
// every ticket has a row: its id, what the teacher says about it, and what it got.
export const X_NOTE = 28, PANEL = { left: 28, step: 290, says: 34, got: 96 }, BLOCK = { shipped: 74, ruled: 206, row: 16, first: 18, strays: 84, again: 100 }, CALL = { y: 364 };
const panelX = (place) => PANEL.left + place * PANEL.step;
const rowAt = (top, which) => top + BLOCK.first + which * BLOCK.row;
// The steps that read the first three calls by position.
const READS = ['first', 'second', 'third'];
// The head of a call read by position, which counts its lines; the line by id that gives a ticket its label, one
// with its id and a label that is one of the labels; the lines of a reply without an id of the call; and the line of
// a call that asks again, numbered on from the calls of the first round. The rings and the drawing share them.
const headOf = (call, place) => `call ${place + 1} by position: ${several(call.lines.length, 'line', 'lines')}`;
const byIdLine = (call, name, labels) => call.lines.find((one) => one.startsWith(`${name}: `) && labels.includes(one.slice(name.length + 2)));
const strayOf = (call) => call.lines.filter((line) => !call.asked.some((name) => line.startsWith(`${name}: `)));
const askedAgain = (one, number, first) => `call ${first + number + 1}: ${one.lines.join(' / ') || 'no line'}`;

// The lines under the blocks, each in the pieces that a ring points into, which make up the line when they are
// joined: the reply of the practice variation, the result by position, the result by id, and the result of the
// practice variation.
export function linesOf(trace) {
  const { tickets, shipped, ruled, practice } = trace;
  const count = tickets.length;
  const { names, twice } = parts(trace);
  return {
    practice: twice ? ['practice: one reply says ', twice[0], ', and then ', twice[1]] : ['practice: no reply says two things about one ticket'],
    shipped: ['by position: ', `${Object.keys(shipped.labels).length} of ${count} tickets have a label`, ', and ', `${shipped.wrong} of them ${shipped.wrong === 1 ? 'is' : 'are'} not what the teacher said`],
    rule: ['by id: ', `${Object.keys(ruled.labels).length} of ${count} have a label`, ', ', `${ruled.wrong} ${ruled.wrong === 1 ? 'is' : 'are'} not what the teacher said`,
      `, ${several(names.length, 'ticket was', 'tickets were')} asked again${ruled.waiting.length ? `, and ${listed(ruled.waiting)} ${ruled.waiting.length === 1 ? 'was' : 'were'} given back` : ''}`],
    practiceResult: ['practice: an id with two labels: the first is taken as shipped ', `(${practice.shipped.wrong} wrong)`, '; the answer asks again ', `(${practice.answer.wrong} wrong)`],
  };
}

// The drawable state at `elapsed` seconds: how much of each part is drawn, the caption, and the motion: how far
// each part has come into its place, and the rings.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { first, again } = parts(trace);
  const rowsOf = (place) => (place < trace.shipped.calls.length ? trace.shipped.calls[place].asked.length : 0);
  const { tickets, says, shipped, ruled } = trace;
  const count = tickets.length;
  // The moment that the place-th of `total` parts is counted in, when they come one after another over `span`
  // seconds from `from`; and the place of a ticket among all of them.
  const at = (from, span, place, total) => from + span * place / Math.max(1, total);
  const placeOf = (name) => tickets.findIndex(([other]) => other === name);
  const spans = [1.2, 1.6, 1.6];
  const shownCalls = shipped.calls.slice(0, 3), firstCalls = ruled.calls.slice(0, Math.min(first, 3));
  const motion = {
    // Each ticket rises into its row as it is counted in, and what the teacher says about it a tenth of a second
    // later; the head of a call drops in with its first ticket.
    ids: tickets.map((ticket, place) => state('start', at(0.3, 1.8, place, count), COME)),
    says: tickets.map((ticket, place) => state('start', at(0.3, 1.8, place, count) + 0.1, COME)),
    heads: shownCalls.map((call) => state('start', at(0.3, 1.8, placeOf(call.asked[0]), count), COME)),
    // Read by position, the line that a row gets rises in as the row is read, and the head of the call, which now
    // counts its lines, drops in with the first of them.
    read: shownCalls.map((call, place) => ({ head: state(READS[place], 0.4, COME), rows: call.asked.map((name, which) => state(READS[place], at(0.4, spans[place], which, rowsOf(place)), COME)) })),
    // Read by id, a call drops in with its head, its rows rise in a tenth of a second apart, and what each row got
    // rises in after it.
    ruled: firstCalls.map((call, place) => {
      const from = at(0.4, 2.4, place, first);
      return { head: state('ids', from, COME), rows: call.asked.map((name, which) => state('ids', from + 0.1 * which, COME)), got: call.asked.map((name, which) => state('ids', from + 0.1 * which + 0.15, COME)) };
    }),
    again: again.map((call, place) => state('again', at(1.2, 0.8, place, again.length), COME)),
    texts: { strays: state('again', 0.3, 0.5), shippedLine: state('third', 2.8, 0.5), ruleLine: state('again', 2.8, 0.5), practice: state('practice', 0.4, 0.5), practiceLine: state('practice', 2.6, 0.5) },
  };

  // The rings: what each step points at, each closing in 0.3 seconds and fading in 0.4 more, gone before its step
  // ends.
  const rings = [];
  const ringOn = (spec, color, kind, start) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, start, RING_CLOSE), gone = ramp(local, start + 0.35, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  const part = (x, y, before, text) => ({ x, y, before, text, pad: 2 });
  const lines = linesOf(trace);
  shownCalls.forEach((call, place) => {
    const x = panelX(place);
    // The tickets of a call, once the last of them has come: four in a call.
    const longest = call.asked.map((name) => says[name]).reduce((most, one) => (one.length > most.length ? one : most), '');
    ringOn({ x, y: rowAt(BLOCK.shipped, 0), before: '', text: longest, rows: call.asked.length, pad: 3 }, INK, 'start', at(0.3, 1.8, placeOf(call.asked[call.asked.length - 1]), count) + 0.1 + COME);
    // Read by position: a line that was not written for its ticket, or none, in red as it lands, and one that is
    // right only by luck in white; then the head of the call, which counts its lines, in red when they are not one
    // for each ticket.
    const { rows, wrong: off, none, lucky } = byPosition(call, says);
    const landed = (which) => at(0.4, spans[place], which, rows.length) + COME;
    // In a call where every label lands on its own ticket, each label in white as it lands.
    const clean = !off.length && !none.length;
    rows.forEach((row, which) => {
      const ring = part(x + PANEL.got, rowAt(BLOCK.shipped, which), '', row.got === null ? '(no label)' : row.got);
      if (off.includes(row.name) || none.includes(row.name)) ringOn(ring, RED, READS[place], landed(which));
      else if (clean || lucky.includes(row.name)) ringOn(ring, INK, READS[place], landed(which));
    });
    ringOn(part(x, BLOCK.shipped, '', headOf(call, place)), call.lines.length !== call.asked.length ? RED : INK, READS[place], landed(rows.length - 1) + 0.3);
  });
  ringOn(part(X_NOTE, 386, lines.shipped.slice(0, 3).join(''), lines.shipped[3]), RED, 'third', 3.4);
  firstCalls.forEach((call, place) => {
    const x = panelX(place), from = at(0.4, 2.4, place, first);
    const byRow = place < shipped.calls.length ? byPosition(shipped.calls[place], says).rows : [];
    // Read by id: a ticket without a line as it lands, and each label that by position was not what the teacher
    // said, which now lands on its own ticket.
    call.asked.forEach((name, which) => {
      const line = byIdLine(call, name, trace.labels);
      const y = rowAt(BLOCK.ruled, which), landed = from + 0.1 * which + 0.15 + COME;
      if (!line) ringOn(part(x + PANEL.got, y, '', 'no line: asked again'), INK, 'ids', landed);
      else if (byRow[which] && byRow[which].got !== says[name]) ringOn(part(x + PANEL.got, y, '', line.slice(name.length + 2)), GREEN, 'ids', landed);
    });
    // The line that was left out, and each call that asks again as it lands.
    const stray = strayOf(call);
    if (stray.length) ringOn(part(x, BLOCK.ruled + BLOCK.strays, 'left out: ', stray.join(' / ')), INK, 'again', 0.9);
    again.map((one, number) => [one, number]).filter(([one]) => one.asked.some((name) => call.asked.includes(name))).forEach(([one, number], which) => {
      ringOn(part(x, BLOCK.ruled + BLOCK.again + which * BLOCK.row, '', askedAgain(one, number, first)), GREEN, 'again', at(1.2, 0.8, number, again.length) + COME);
    });
  });
  ringOn(part(X_NOTE, 404, lines.rule[0], lines.rule[1]), GREEN, 'again', 3.3);
  ringOn(part(X_NOTE, 404, lines.rule.slice(0, 3).join(''), lines.rule[3]), GREEN, 'again', 3.6);
  if (lines.practice.length > 1) {
    ringOn(part(X_NOTE, CALL.y, lines.practice[0], lines.practice[1]), AMBER, 'practice', 1.0);
    ringOn(part(X_NOTE, CALL.y, lines.practice.slice(0, 3).join(''), lines.practice[3]), AMBER, 'practice', 1.4);
  }
  ringOn(part(X_NOTE, 422, lines.practiceResult[0], lines.practiceResult[1]), AMBER, 'practice', 3.2);
  ringOn(part(X_NOTE, 422, lines.practiceResult.slice(0, 3).join(''), lines.practiceResult[3]), AMBER, 'practice', 3.5);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The tickets, with what the teacher says about each.
    tickets: Math.ceil(state('start', 0.3, 1.8) * trace.tickets.length),
    // The three calls read by position: in each, one row after another.
    shipped: [Math.ceil(state('first', 0.4, 1.2) * rowsOf(0)), Math.ceil(state('second', 0.4, 1.6) * rowsOf(1)), Math.ceil(state('third', 0.4, 1.6) * rowsOf(2))],
    shippedLine: state('third', 2.8, 0.5),
    // The calls of the first round read by id, one call after another; then what is left out, and the calls that ask again.
    ruled: Math.ceil(state('ids', 0.4, 2.4) * first),
    strays: state('again', 0.3, 0.5),
    again: Math.ceil(state('again', 1.2, 0.8) * again.length),
    ruleLine: state('again', 2.8, 0.5),
    // The practice variation: the reply that says two things, and the result.
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished,
    motion: { ...motion, rings } };
}

// ------------------------------------------------------------------ drawing

const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// The motion of a scene that has none: every part in its place, and no ring.
const REST = { rings: [], ids: [], says: [], heads: [], read: [], ruled: [], again: [], texts: {} };
// How far a part has come: all the way when the scene has no motion for it.
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
// How far a part still is from its place, at a progress.
const away = (progress) => DROP * (1 - ease(progress));
// The width of a text as it is drawn; where the canvas cannot measure, 6.3 px a character.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// The box of a ring: around a part of a text, from its top to a little under its foot; or around the rows of a
// call, from the first id to the end of the longest of what the teacher says.
function boxOf(ctx, ring) {
  if (ring.rows) return [ring.x - ring.pad, ring.y - 9 - ring.pad, PANEL.says + widthOf(ctx, ring.text) + 2 * ring.pad, BLOCK.row * (ring.rows - 1) + 11 + 2 * ring.pad];
  const left = ring.x + widthOf(ctx, ring.before);
  return [left - ring.pad, ring.y - 9 - ring.pad, widthOf(ctx, ring.text) + 2 * ring.pad, 11 + 2 * ring.pad];
}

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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const m = scene.motion ?? REST;
  // A text that comes into its place as it fades in: it rises from under it, or, a heading, drops from over it.
  const rise = (progress, text, x, y, color) => say(progress, text, x, y + away(progress), color);
  const drop = (progress, text, x, y, color) => say(progress, text, x, y - away(progress), color);
  const off = (key) => away(got(m.texts, key));
  const { trace } = scene;
  const { tickets, says, shipped, ruled } = trace;
  const { first, again } = parts(trace);
  const lines = linesOf(trace);
  label_(ctx, 'several tickets in one call: which line of the reply belongs to which ticket?', X_NOTE, 30, INK, 13);
  label_(ctx, 'the same replies of the teacher, read by position above and by id below', X_NOTE, 50, DIM);

  // The upper block: every call of the first round read by position. A ticket that has come stands with what the
  // teacher says about it; when its call has been read, with the line that it got.
  shipped.calls.slice(0, 3).forEach((call, place) => {
    const x = panelX(place), done = scene.shipped[place], read = m.read[place];
    const { rows } = byPosition(call, says);
    const shown = rows.filter((row) => tickets.findIndex(([name]) => name === row.name) < scene.tickets);
    if (shown.length && done > 0) drop(got(read, 'head'), headOf(call, place), x, BLOCK.shipped, call.lines.length !== call.asked.length ? RED : DIM);
    else if (shown.length) drop(got(m.heads, place), `call ${place + 1}`, x, BLOCK.shipped, DIM);
    shown.forEach((row, which) => {
      const y = rowAt(BLOCK.shipped, which), ticket = tickets.findIndex(([name]) => name === row.name);
      rise(got(m.ids, ticket), row.name, x, y, INK);
      rise(got(m.says, ticket), row.says, x + PANEL.says, y, DIM);
      if (which < done) rise(got(read?.rows, which), row.got === null ? '(no label)' : row.got, x + PANEL.got, y, row.got === row.says ? INK : RED);
    });
  });

  // The lower block: the same calls read by id, the lines that were left out, and the calls that ask again.
  ruled.calls.slice(0, Math.min(first, 3)).forEach((call, place) => {
    if (place >= scene.ruled) return;
    const x = panelX(place), panel = m.ruled[place];
    drop(got(panel, 'head'), `call ${place + 1} by id: ${several(call.lines.length, 'line', 'lines')}`, x, BLOCK.ruled, DIM);
    call.asked.forEach((name, which) => {
      const y = rowAt(BLOCK.ruled, which);
      const line = byIdLine(call, name, trace.labels);
      rise(got(panel?.rows, which), name, x, y, INK);
      rise(got(panel?.rows, which), says[name], x + PANEL.says, y, DIM);
      rise(got(panel?.got, which), line ? line.slice(name.length + 2) : 'no line: asked again', x + PANEL.got, y, line ? GREEN : INK);
    });
    const stray = strayOf(call);
    if (stray.length) say(scene.strays, `left out: ${stray.join(' / ')}`, x, BLOCK.ruled + BLOCK.strays + off('strays'), DIM);
    const later = again.slice(0, scene.again).map((one, number) => [one, number]).filter(([one]) => one.asked.some((name) => call.asked.includes(name)));
    later.forEach(([one, number], which) => rise(got(m.again, number), askedAgain(one, number, first), x, BLOCK.ruled + BLOCK.again + which * BLOCK.row, GREEN));
  });

  // The practice variation: the reply that says two things about one ticket.
  say(scene.practice, lines.practice.join(''), X_NOTE, CALL.y + off('practice'), AMBER);

  say(scene.shippedLine, lines.shipped.join(''), X_NOTE, 386 + off('shippedLine'), RED);
  say(scene.ruleLine, lines.rule.join(''), X_NOTE, 404 + off('ruleLine'), GREEN);
  say(scene.practiceLine, lines.practiceResult.join(''), X_NOTE, 422 + off('practiceLine'), AMBER);

  // The key.
  bar(29, 444, 18, 6, DIM);
  label_(ctx, 'what the teacher says', 54, 451);
  bar(240, 444, 18, 6, RED);
  label_(ctx, 'not what the teacher said', 265, 451);
  bar(470, 444, 18, 6, GREEN);
  label_(ctx, 'taken by its id', 495, 451);
  bar(640, 444, 18, 6, AMBER);
  label_(ctx, 'practice: an id twice', 665, 451);

  // The rings, over everything else: each closes in on its part of a text, or on the rows of a call, and then fades.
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
