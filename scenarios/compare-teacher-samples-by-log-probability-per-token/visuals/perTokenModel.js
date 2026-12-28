// The lesson's animation, without a DOM: the same total, per_token, tokens,
// kept, and shortest_kept as solution.py (and both versions of long_enough
// of the practice variation), run on the same samples
// (python/fixtures/samples.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// A sample is a text and the log probability of each of its tokens: { text, logprobs }.
// total: what shipped, the log probability of the whole text, which is the sum over its tokens.
export const total = (sample) => sample.logprobs.reduce((sum, value) => sum + value, 0);
// per_token: the rule, the same sum divided by the number of tokens. A sample with no tokens gets minus infinity.
export const perToken = (sample) => (sample.logprobs.length === 0 ? -Infinity : total(sample) / sample.logprobs.length);
// tokens: the number of tokens of a sample.
export const tokens = (sample) => sample.logprobs.length;
// The first item with the highest score, as max with a key gives it in Python; no items are an error there too.
function best(items, score) {
  if (items.length === 0) throw named('ValueError', 'max() arg is an empty sequence');
  return items.reduce((first, item) => (score(item) > score(first) ? item : first));
}
// kept: for each ticket the sample with the highest score. score is a function of a sample.
export const kept = (tickets, score) => tickets.map((samples) => best(samples, score));
// shortest_kept: in how many tickets the sample that was kept is as short as the shortest sample of its ticket.
export function shortestKept(tickets, picks) {
  let count = 0;
  for (let place = 0; place < Math.min(tickets.length, picks.length); place += 1) {
    if (tickets[place].length === 0) throw named('ValueError', 'min() arg is an empty sequence');
    if (tokens(picks[place]) === Math.min(...tickets[place].map(tokens))) count += 1;
  }
  if (tickets.length !== picks.length) throw named('ValueError', 'the tickets and the picks have different lengths');
  return count;
}
// long_enough, of the practice variation: as the file ships every sample is in the choice; in the answer the
// samples with at least so many tokens, and all of them when none is long enough.
export function longEnough(samples, least, how) {
  if (how === 'shipped') return samples;
  const enough = samples.filter((sample) => tokens(sample) >= least);
  return enough.length === 0 ? samples : enough;
}
// A number kept to nine digits: a sum of the same numbers differs in its last digits from one language to another.
export const nine = (value) => Number(value.toPrecision(9));

export function buildTrace(data) {
  const { tickets } = data;
  const { least } = data.practice;
  // The picture tells of the first ticket, and has room for nine samples.
  if (tickets.length === 0) throw named('IndexError', 'list index out of range');
  if (tickets.reduce((sum, samples) => sum + samples.length, 0) > ROWS.room) throw named('ValueError', `more than ${ROWS.room} samples`);
  const shipped = kept(tickets, total), ruled = kept(tickets, perToken);
  if (ruled.some((pick) => tokens(pick) === 0)) throw named('ValueError', 'a ticket whose samples have no tokens');
  const practice = (how) => data.practice.tickets.map((samples) => {
    const pick = best(longEnough(samples, least, how), perToken);
    return { text: pick.text, tokens: tokens(pick), each: nine(perToken(pick)) };
  });
  return {
    tickets: tickets.map((samples, place) => ({
      samples: samples.map((sample) => ({ text: sample.text, logprobs: sample.logprobs, tokens: tokens(sample), total: nine(total(sample)), each: nine(perToken(sample)), short: tokens(sample) < least })),
      shipped: samples.indexOf(shipped[place]), rule: samples.indexOf(ruled[place]) })),
    shipped: { shortest: shortestKept(tickets, shipped), tokens: shipped.map(tokens) },
    rule: { shortest: shortestKept(tickets, ruled), tokens: ruled.map(tokens), probability: nine(Math.exp(perToken(ruled[0]))) },
    practice: { least, shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The samples, their totals, what shipped keeps, the numbers per
// token, what the rule keeps, what a number per token means, and the practice variation.
const DURATION = { start: 4.4, total: 4.2, shipped: 4.4, each: 4.2, rule: 4.4, means: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// A number with two decimals, as the Python output writes it; minus infinity as Python writes it.
export const two = (value) => (value === -Infinity ? '-inf' : value.toFixed(2));
// What the picks have: the tokens of one pick, or of several in a row.
export const have = (numbers) => (numbers.length === 1 ? `the pick has ${several(numbers[0], 'token', 'tokens')}` : `the picks have ${joined(numbers)} tokens`);
// A sample by its text, in quotes; a sample with no tokens has no text to show.
export const quoted = (sample) => (sample.tokens === 0 ? 'the empty sample' : `"${sample.text}"`);
// How many of the picks are the shortest sample of their ticket.
export const shortest = (number, count) => `${number} of ${count} ${number === 1 ? 'is the shortest sample of its ticket' : 'are the shortest sample of their ticket'}`;
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, shipped, rule, practice } = trace;
  const count = tickets.length, all = tickets.reduce((sum, ticket) => sum + ticket.samples.length, 0);
  const first = tickets[0];
  const short = first.samples[first.shipped], whole = first.samples[first.rule];
  const same = tickets.filter((ticket) => ticket.shipped === ticket.rule).length;
  const of = `of ${several(count, 'ticket', 'tickets')}`;
  push('start', `For ${count === 1 ? '1 ticket' : `each ${of}`} the teacher wrote samples, ${all} in all, and one of them is kept as the target for the student. A column stands for each token: the less likely the teacher found the token, the higher its column.`);
  push('total', 'What shipped compared the samples by their total log probability, the sum over the tokens. No log probability is above 0, so every token more lowers the total.');
  push('shipped', `For ticket 1 ${quoted(short)} has the highest total, with ${several(short.tokens, 'token', 'tokens')}. For ${shipped.shortest} ${of} the sample that is kept is the shortest of its ticket.`);
  push('each', 'The rule divides the total by the number of tokens. That is the log probability per token: how likely the teacher found a typical token of the text, whatever its length.');
  push('rule', `Per token, ticket 1 keeps ${whole === short ? `the same sample, with ${two(whole.each)} a token` : `${quoted(whole)} with ${two(whole.each)} a token, where ${quoted(short)} has ${two(short.each)}`}. For ${rule.shortest} ${of} the pick is the shortest sample${
    same ? `, and for ${same} of them both ways keep the same sample` : ''}.`);
  push('means', `${two(whole.each)} a token means that a typical token of that text had a probability of ${two(rule.probability)}. Per token says nothing about the length: a text of 2 likely tokens can still win.`);
  push('practice', `Practice variation: samples under ${practice.least} tokens are left out of the choice, unless no sample of the ticket is long enough. Per token alone, ${have(practice.shipped.map((pick) => pick.tokens))}; with the change, ${joined(practice.answer.map((pick) => pick.tokens))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// A row for each sample, three rows to a ticket: the text, a column for each token, the number of tokens, the
// total, the log probability per token, and the word "kept" under the way that keeps the sample.
export const X_NOTE = 28;
export const ROWS = { room: 9, head: 78, first: 104, pitch: 22, gap: 10, text: 96, letters: 33, columns: 340, wide: 8, step: 10, scale: 20, high: 18, most: 13, count: 500, total: 590, each: 680, shipped: 730, rule: 820, note: 322 };
// The line of a sample, from its place among all samples and the number of its ticket: the samples of a ticket
// stand together, and the tickets a little apart.
export const yOfRow = (row, ticket) => ROWS.first + row * ROWS.pitch + ticket * ROWS.gap;
// A text that is longer than its place is cut, with three points where it was cut.
export const short = (text) => (text.length > ROWS.letters ? `${text.slice(0, ROWS.letters - 3)}...` : text);
// The height of the column of a token: 2 for every tenth under 0, at least 1, and no higher than the row has room for.
export const highOf = (logprob) => Math.max(1, Math.min(ROWS.high, Math.round(-logprob * ROWS.scale)));

// The drawable state at `elapsed` seconds: how many rows, totals and numbers per token are there, for how many
// tickets each way has made its choice, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = trace.tickets.reduce((sum, ticket) => sum + ticket.samples.length, 0), count = trace.tickets.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The samples with their columns, one after another.
    rows: Math.ceil(state('start', 0.4, 2.6) * rows),
    // The totals, and then for one ticket after another the sample that shipped keeps, and the result.
    totals: Math.ceil(state('total', 0.4, 2.2) * rows),
    shippedPicks: Math.ceil(state('shipped', 0.4, 1.8) * count),
    shippedLine: state('shipped', 2.8, 0.5),
    // The numbers per token, the sample that the rule keeps, and the result.
    eachs: Math.ceil(state('each', 0.4, 2.2) * rows),
    rulePicks: Math.ceil(state('rule', 0.4, 1.8) * count),
    ruleLine: state('rule', 2.8, 0.5),
    means: state('means', 0.4, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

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
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { tickets, shipped, rule, practice } = trace;
  const count = tickets.length;
  const times = (number) => (number === 1 ? '1 time' : `${number} times`);
  label_(ctx, `${several(count, 'ticket', 'tickets')}: by the total the shortest sample is kept ${times(shipped.shortest)}, and per token ${times(rule.shortest)}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a tick for each token of a sample, and over it a column: the higher the column, the less likely the teacher found the token', X_NOTE, 50, DIM);

  // The heads of the table.
  label_(ctx, 'sample', ROWS.text, ROWS.head);
  label_(ctx, 'its tokens', ROWS.columns, ROWS.head);
  label_(ctx, 'total', ROWS.total, ROWS.head, scene.totals > 0 ? RED : DIM, 10.5, 'right');
  label_(ctx, 'per token', ROWS.each, ROWS.head, scene.eachs > 0 ? GREEN : DIM, 10.5, 'right');
  label_(ctx, 'as shipped', ROWS.shipped, ROWS.head, scene.shippedPicks > 0 ? RED : DIM);
  label_(ctx, 'the rule', ROWS.rule, ROWS.head, scene.rulePicks > 0 ? GREEN : DIM);

  // A row for each sample that has come. The number of tokens turns amber, in the practice variation, where the
  // sample is too short to be in the choice.
  let row = 0;
  tickets.forEach((ticket, number) => {
    ticket.samples.forEach((sample, place) => {
      const y = yOfRow(row, number);
      const seen = row < scene.rows;
      if (place === 0 && seen) label_(ctx, `ticket ${number + 1}`, X_NOTE, y);
      if (seen) {
        label_(ctx, short(sample.text), ROWS.text, y, INK);
        // A tick for each token, and over it a column that is as high as the token was unlikely.
        sample.logprobs.slice(0, ROWS.most).forEach((logprob, token) => {
          bar(ROWS.columns + ROWS.step * token, y + 1, ROWS.wide, 2, TRACK);
          bar(ROWS.columns + ROWS.step * token, y - highOf(logprob), ROWS.wide, highOf(logprob), DIM);
        });
        if (sample.tokens > ROWS.most) label_(ctx, '+', ROWS.columns + ROWS.step * ROWS.most + 2, y);
        label_(ctx, String(sample.tokens), ROWS.count, y, scene.practice > 0 && sample.short ? AMBER : DIM, 10.5, 'right');
      }
      const kept_ = number < scene.shippedPicks && place === ticket.shipped, ruled = number < scene.rulePicks && place === ticket.rule;
      if (row < scene.totals) label_(ctx, two(sample.total), ROWS.total, y, kept_ ? RED : DIM, 10.5, 'right');
      if (row < scene.eachs) label_(ctx, two(sample.each), ROWS.each, y, ruled ? GREEN : DIM, 10.5, 'right');
      if (kept_) label_(ctx, 'kept', ROWS.shipped, y, RED);
      if (ruled) label_(ctx, 'kept', ROWS.rule, y, GREEN);
      row += 1;
    });
  });

  // What a number per token means, and the practice variation.
  const whole = tickets[0].samples[tickets[0].rule];
  say(scene.means, `${two(whole.each)} a token: a typical token of "${short(whole.text)}" had a probability of ${two(rule.probability)}`, X_NOTE, ROWS.note, GREEN);
  say(scene.practice, 'practice: a sample that is too short is left out of the choice, unless no sample of its ticket is long enough', X_NOTE, 342, AMBER);
  say(scene.practice, `practice: an amber number marks a sample under ${practice.least} tokens, which is left out where its ticket has one that is long enough`, X_NOTE, 364, AMBER);

  say(scene.shippedLine, `as shipped: by the total, ${have(shipped.tokens)}, and ${shortest(shipped.shortest, count)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: per token, ${have(rule.tokens)}, and ${shortest(rule.shortest, count)}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: in its own tickets, per token alone, ${have(practice.shipped.map((pick) => pick.tokens))}; with the change, ${joined(practice.answer.map((pick) => pick.tokens))}`, X_NOTE, 422, AMBER);

  // The key.
  bar(30, 449, 8, 2, TRACK);
  bar(30, 440, 8, 8, DIM);
  label_(ctx, 'a token', 46, 451);
  bar(140, 446, 18, 2, RED);
  label_(ctx, 'the highest total: kept as shipped', 165, 451);
  bar(450, 446, 18, 2, GREEN);
  label_(ctx, 'the highest per token: kept with the rule', 475, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
