// The lesson's animation, without a DOM: the same batches, teacher,
// as_shipped, read, and by_the_rule as solution.py (and both versions of
// read of the practice variation), run on the same twelve tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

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
  const { first, again } = parts(trace);
  const rowsOf = (place) => (place < trace.shipped.calls.length ? trace.shipped.calls[place].asked.length : 0);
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
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Three calls stand side by side, read by position in the upper block and by id in the lower one. In a block
// every ticket has a row: its id, what the teacher says about it, and what it got.
export const X_NOTE = 28, PANEL = { left: 28, step: 290, says: 34, got: 96 }, BLOCK = { shipped: 74, ruled: 206, row: 16, first: 18, strays: 84, again: 100 }, CALL = { y: 364 };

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
  const { trace } = scene;
  const { tickets, says, shipped, ruled, practice } = trace;
  const count = tickets.length;
  const { first, again, names, twice } = parts(trace);
  label_(ctx, 'several tickets in one call: which line of the reply belongs to which ticket?', X_NOTE, 30, INK, 13);
  label_(ctx, 'the same replies of the teacher, read by position above and by id below', X_NOTE, 50, DIM);

  // The upper block: every call of the first round read by position. A ticket that has come stands with what the
  // teacher says about it; when its call has been read, with the line that it got.
  shipped.calls.slice(0, 3).forEach((call, place) => {
    const x = PANEL.left + place * PANEL.step, done = scene.shipped[place];
    const { rows } = byPosition(call, says);
    const shown = rows.filter((row) => tickets.findIndex(([name]) => name === row.name) < scene.tickets);
    if (shown.length) label_(ctx, done > 0 ? `call ${place + 1} by position: ${several(call.lines.length, 'line', 'lines')}` : `call ${place + 1}`, x, BLOCK.shipped, done > 0 && call.lines.length !== call.asked.length ? RED : DIM);
    shown.forEach((row, which) => {
      const y = BLOCK.shipped + BLOCK.first + which * BLOCK.row;
      label_(ctx, row.name, x, y, INK);
      label_(ctx, row.says, x + PANEL.says, y, DIM);
      if (which < done) label_(ctx, row.got === null ? '(no label)' : row.got, x + PANEL.got, y, row.got === row.says ? INK : RED);
    });
  });

  // The lower block: the same calls read by id, the lines that were left out, and the calls that ask again.
  ruled.calls.slice(0, Math.min(first, 3)).forEach((call, place) => {
    if (place >= scene.ruled) return;
    const x = PANEL.left + place * PANEL.step;
    label_(ctx, `call ${place + 1} by id: ${several(call.lines.length, 'line', 'lines')}`, x, BLOCK.ruled, DIM);
    call.asked.forEach((name, which) => {
      const y = BLOCK.ruled + BLOCK.first + which * BLOCK.row;
      const line = call.lines.find((one) => one.startsWith(`${name}: `) && trace.labels.includes(one.slice(name.length + 2)));
      label_(ctx, name, x, y, INK);
      label_(ctx, says[name], x + PANEL.says, y, DIM);
      label_(ctx, line ? line.slice(name.length + 2) : 'no line: asked again', x + PANEL.got, y, line ? GREEN : INK);
    });
    const stray = call.lines.filter((line) => !call.asked.some((name) => line.startsWith(`${name}: `)));
    if (stray.length) say(scene.strays, `left out: ${stray.join(' / ')}`, x, BLOCK.ruled + BLOCK.strays, DIM);
    const later = again.slice(0, scene.again).map((one, which) => [one, first + which + 1]).filter(([one]) => one.asked.some((name) => call.asked.includes(name)));
    later.forEach(([one, number], which) => label_(ctx, `call ${number}: ${one.lines.join(' / ') || 'no line'}`, x, BLOCK.ruled + BLOCK.again + which * BLOCK.row, GREEN));
  });

  // The practice variation: the reply that says two things about one ticket.
  say(scene.practice, twice ? `practice: one reply says ${twice[0]}, and then ${twice[1]}` : 'practice: no reply says two things about one ticket', X_NOTE, CALL.y, AMBER);

  say(scene.shippedLine, `by position: ${Object.keys(shipped.labels).length} of ${count} tickets have a label, and ${shipped.wrong} of them ${shipped.wrong === 1 ? 'is' : 'are'} not what the teacher said`, X_NOTE, 386, RED);
  say(scene.ruleLine, `by id: ${Object.keys(ruled.labels).length} of ${count} have a label, ${ruled.wrong} ${ruled.wrong === 1 ? 'is' : 'are'} not what the teacher said, ${several(names.length, 'ticket was', 'tickets were')} asked again${ruled.waiting.length ? `, and ${listed(ruled.waiting)} ${ruled.waiting.length === 1 ? 'was' : 'were'} given back` : ''}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: an id with two labels: the first is taken as shipped (${practice.shipped.wrong} wrong); the answer asks again (${practice.answer.wrong} wrong)`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 444, 18, 6, DIM);
  label_(ctx, 'what the teacher says', 54, 451);
  bar(240, 444, 18, 6, RED);
  label_(ctx, 'not what the teacher said', 265, 451);
  bar(470, 444, 18, 6, GREEN);
  label_(ctx, 'taken by its id', 495, 451);
  bar(640, 444, 18, 6, AMBER);
  label_(ctx, 'practice: an id twice', 665, 451);
}
