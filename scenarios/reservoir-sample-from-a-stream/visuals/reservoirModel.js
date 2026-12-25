// The lesson's animation, without a DOM: the same first_lines and reservoir as
// solution.py, run on the same twenty tickets (python/fixtures/tickets.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. Honest shortcuts: the draws of
// the lesson's seed, the counts over ten thousand seeds, and the samples of
// the practice variation all come from the fixture, where Python tests pin
// them to random.Random (the standard library's generator is not
// reimplemented here); the reservoir itself is replayed from those draws.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// first_lines from solution.py: what shipped.
export const firstLines = (items, k) => items.slice(0, k);

// reservoir from solution.py. `rng.randrange(bound)` gives a whole number from 0 to bound - 1.
export function reservoir(items, k, rng) {
  if (k < 1) throw new RangeError(`the sample needs at least 1 item, got ${k}`);
  const sample = [];
  items.forEach((item, index) => {
    const seen = index + 1;
    if (seen <= k) sample.push(item);
    else {
      const slot = rng.randrange(seen);
      if (slot < k) sample[slot] = item;
    }
  });
  return sample;
}

// A generator that plays back a list of draws, and refuses one that does not fit its bound.
export function scripted(draws) {
  let next = 0;
  return { randrange(bound) {
    const result = draws[next];
    next += 1;
    if (!(result >= 0 && result < bound)) throw new RangeError(`draw ${result} does not fit under ${bound}`);
    return result;
  } };
}

const names = (rows) => rows.map((row) => row[0]);
const hours = (rows) => [Math.min(...rows.map((row) => row[1])), Math.max(...rows.map((row) => row[1]))];

export function buildTrace(data) {
  const { tickets, k } = data;
  const shipped = firstLines(tickets, k);
  const sample = reservoir(tickets, k, scripted(data.draws));
  const slots = names(tickets.slice(0, k));
  const steps = tickets.slice(k).map((ticket, index) => {
    const slot = data.draws[index];
    let replaces = null;
    if (slot < k) { replaces = slots[slot]; slots[slot] = ticket[0]; }
    return { ticket: ticket[0], seen: k + index + 1, slot, replaces };
  });
  return {
    tickets: tickets.map((ticket) => [...ticket]), k, seed: data.seed,
    shipped: { sample: names(shipped), hours: hours(shipped) },
    steps,
    sample: names(sample), sorted: names(sample).sort(), hours: hours(sample),
    counts: { ...data.counts, reservoir: [...data.counts.reservoir] },
    practice: { ...data.practice, samples: { ...data.practice.samples } },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The stream, what shipped took,
// the reservoir filling, the first replacements, a run of tickets that pass,
// the rest of the stream, the count over many seeds, and the practice
// variation.
const DURATION = { intro: 3.8, shipped: 3.8, fill: 3.6, first: 5.0, passes: 4.6, rest: 5.0, fair: 4.6, practice: 4.4 };
// Which steps (tickets after the first k) each of the three walking beats shows, and how long each takes.
const WALK = { first: { from: 0, to: 3, start: 0.5, every: 1.4 }, passes: { from: 3, to: 8, start: 0.4, every: 0.8 }, rest: { from: 8, to: 15, start: 0.4, every: 0.62 } };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, k, steps, shipped, counts, practice } = trace;
  const first = steps.slice(WALK.first.from, WALK.first.to);
  const passes = steps.slice(WALK.passes.from, WALK.passes.to);
  const rest = steps.slice(WALK.rest.from, WALK.rest.to);
  const taken = rest.filter((step) => step.replaces);
  push('intro', `A stream of ${tickets.length} tickets, in the order they arrived. Nothing says how many there will be. ${k} are wanted for a spot check.`);
  push('shipped', `What shipped read the first ${k} lines and stopped: ${shipped.sample[0]} to ${shipped.sample[k - 1]}, all from hours ${shipped.hours[0]} to ${shipped.hours[1]}. The other ${tickets.length - k} could never be chosen.`);
  push('fill', `A reservoir starts the same way: the first ${k} tickets fill its ${k} slots. But it reads on.`);
  push('first', `Ticket ${first[0].seen} draws a number from 0 to ${first[0].seen - 1}. It is ${first[0].slot}, under ${k}, so the ticket takes slot ${first[0].slot}. Tickets ${listed(first.slice(1).map((step) => step.seen))} draw ${listed(first.slice(1).map((step) => step.slot))}, and take those slots.`);
  push('passes', `Tickets ${passes[0].seen} to ${passes[passes.length - 1].seen} draw ${listed(passes.map((step) => step.slot))}. None is under ${k}, so they pass. A later ticket has a smaller chance to get in: ${k} in ${passes[passes.length - 1].seen} for the last of these.`);
  const takes = taken.map((step, index) => `${index === 0 ? 'Ticket' : 'ticket'} ${step.seen} draws ${step.slot}`);
  push('rest', `${listed(takes)}, and each takes its slot. The other ${rest.length - taken.length} pass. The sample is ${listed(trace.sorted)}, from hours ${trace.hours[0]} to ${trace.hours[1]}.`);
  push('fair', `Is that fair to the early tickets, which can be thrown out again? Over ${counts.runs} seeds, every ticket is in the sample between ${counts.min} and ${counts.max} times: one time in four, for the first as for the last.`);
  push('practice', `Practice variation: keep a reservoir for each label. An even sample of ${practice.total} misses a label in ${practice.missed} of ${counts.runs} seeds, and ${practice.perLabel} for each label never do.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how much of the stream has been
// read, what the reservoir holds at that point, the draw that is on show, and
// the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const count = (kind, from, every, total) => (beatIndex > indexOf(kind) ? total : (beatIndex === indexOf(kind) && local >= from ? Math.min(total, Math.floor((local - from) / every) + 1) : 0));
  const { tickets, k, steps } = trace;

  const filled = count('fill', 0.4, 0.5, k);
  let done = 0;                                                  // steps whose draw has been made
  for (const [kind, walk] of Object.entries(WALK)) done += count(kind, walk.start, walk.every, walk.to - walk.from);
  const slots = tickets.slice(0, k).map((ticket, index) => (index < filled ? ticket[0] : null));
  steps.slice(0, done).forEach((step) => { if (step.replaces) slots[step.slot] = step.ticket; });
  const walking = beat.kind in WALK;
  const current = walking && done > 0 ? steps[done - 1] : null;
  const arrived = count('intro', 0.3, 0.14, tickets.length);
  const stream = tickets.map(([id, hour], index) => {
    let tag = null;
    if (index < filled) tag = slots.includes(id) ? `slot ${slots.indexOf(id)}` : 'out';
    else if (index >= k && index - k < done) tag = slots.includes(id) ? `slot ${slots.indexOf(id)}` : (steps[index - k].replaces ? 'out' : 'pass');
    return { id, hour, shown: index < arrived, held: slots.includes(id), current: current !== null && current.ticket === id, tag,
      shipped: index < k ? state('shipped', 0.5 + index * 0.3, 0.3) : 0 };
  });
  const byId = Object.fromEntries(tickets.map(([id, hour]) => [id, hour]));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, k, stream,
    slots: slots.map((id, index) => ({ index, ticket: id, hour: id === null ? null : byId[id], fresh: current !== null && current.replaces !== null && current.slot === index })),
    current, shippedLine: state('shipped', 2.2, 0.5),
    chart: { alpha: state('fair', 0.4, 0.8), runs: trace.counts.runs, reservoir: trace.counts.reservoir, expected: trace.counts.expected, min: trace.counts.min, max: trace.counts.max },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, PITCH = 42, CHIP_W = 38, CHIP_H = 20;
const STREAM_Y = 70, SLOT_Y = 158, CHART_TOP = 256, CHART_H = 74;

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
  label(ctx, 'one pass over a stream, and every ticket has the same chance', LEFT, 36, INK, 13);

  // The stream, in the order the tickets arrive.
  label(ctx, 'the stream, in the order the tickets arrived', LEFT, STREAM_Y - 10);
  scene.stream.forEach((ticket, index) => {
    if (!ticket.shown) return;
    const x = LEFT + index * PITCH;
    ctx.fillStyle = CELL;
    ctx.fillRect(x, STREAM_Y, CHIP_W, CHIP_H);
    ctx.strokeStyle = ticket.current ? INK : (ticket.held ? GREEN : (ticket.shipped > 0.5 ? AMBER : LINE));
    ctx.strokeRect(x + 0.5, STREAM_Y + 0.5, CHIP_W - 1, CHIP_H - 1);
    label(ctx, ticket.id, x + CHIP_W / 2, STREAM_Y + 14, ticket.held || ticket.current || ticket.tag === null ? INK : DIM, 10.5, 'center');
    if (ticket.tag) label(ctx, ticket.tag, x + CHIP_W / 2, STREAM_Y + 36, ticket.held ? GREEN : DIM, 10, 'center');
  });
  if (scene.shippedLine > 0) {
    ctx.globalAlpha = scene.shippedLine;
    label(ctx, `what shipped: the first ${scene.k} lines, and nothing after them`, LEFT, STREAM_Y + 54, AMBER);
    ctx.globalAlpha = 1;
  }

  // The reservoir, slot by slot.
  if (scene.slots.some((slot) => slot.ticket !== null)) label(ctx, 'the reservoir', LEFT, SLOT_Y - 10);
  scene.slots.forEach((slot) => {
    if (slot.ticket === null) return;
    const x = LEFT + slot.index * 112;
    ctx.fillStyle = CELL;
    ctx.fillRect(x, SLOT_Y, 104, 26);
    ctx.strokeStyle = slot.fresh ? INK : GREEN;
    ctx.strokeRect(x + 0.5, SLOT_Y + 0.5, 103, 25);
    label(ctx, `slot ${slot.index}`, x + 8, SLOT_Y + 17, DIM);
    label(ctx, slot.ticket, x + 62, SLOT_Y + 17, INK, 11.5);
  });
  if (scene.current) {
    const step = scene.current;
    const verdict = step.replaces ? `under ${scene.k}: it takes slot ${step.slot} from ${step.replaces}` : `not under ${scene.k}: it passes`;
    label(ctx, `ticket ${step.seen}: a number from 0 to ${step.seen - 1} is drawn, and it is ${step.slot}, ${verdict}`, LEFT, SLOT_Y + 50, step.replaces ? GREEN : DIM);
  }

  // How often each ticket is chosen over many seeds, under the ticket itself.
  const { chart } = scene;
  if (chart.alpha > 0) {
    ctx.globalAlpha = chart.alpha;
    label(ctx, `in how many of ${chart.runs} samples is each ticket? what shipped in amber, the reservoir in green`, LEFT, CHART_TOP - 10);
    ctx.strokeStyle = LINE;
    ctx.beginPath(); ctx.moveTo(LEFT, CHART_TOP + CHART_H + 0.5); ctx.lineTo(LEFT + scene.stream.length * PITCH, CHART_TOP + CHART_H + 0.5); ctx.stroke();
    scene.stream.forEach((ticket, index) => {
      const x = LEFT + index * PITCH;
      const shipped = index < scene.k ? 1 : 0;
      ctx.fillStyle = AMBER;
      ctx.fillRect(x + 4, CHART_TOP + CHART_H * (1 - shipped), 13, CHART_H * shipped);
      ctx.fillStyle = GREEN;
      const share = chart.reservoir[index] / chart.runs;
      ctx.fillRect(x + 21, CHART_TOP + CHART_H * (1 - share), 13, CHART_H * share);
    });
    label(ctx, `the first ${scene.k}: every time`, LEFT + scene.k * PITCH + 6, CHART_TOP + 12, AMBER);
    label(ctx, `every ticket: ${chart.min} to ${chart.max} times, where ${chart.expected} is one in four`, LEFT + scene.k * PITCH + 6, CHART_TOP + 30, GREEN);
    ctx.globalAlpha = 1;
  }
  if (scene.practice > 0) {
    const practice = scene.practiceTrace;
    ctx.globalAlpha = scene.practice;
    label(ctx, `practice: a reservoir of ${practice.perLabel} for each label keeps every label; one even sample of ${practice.total} misses one in ${practice.missed} of ${chart.runs}`, LEFT, 362, AMBER);
    ctx.globalAlpha = 1;
  }

  // The key.
  ctx.strokeStyle = GREEN; ctx.strokeRect(LEFT + 0.5, 432.5, 21, 12);
  ctx.strokeStyle = AMBER; ctx.strokeRect(300.5, 432.5, 21, 12);
  ctx.strokeStyle = INK; ctx.strokeRect(590.5, 432.5, 21, 12);
  label(ctx, 'a ticket in the reservoir', LEFT + 30, 443);
  label(ctx, 'a ticket what shipped took', 330, 443);
  label(ctx, 'the ticket being read', 620, 443);
  label(ctx, 'ticket number n gets in with a chance of k in n, and may be thrown out again by a later one', LEFT, 468);
  ctx.globalAlpha = 1;
}
