// The lesson's animation, without a DOM: the same overall, by_slice, and
// on_mix as solution.py (and the practice answer's pooled_mix), run on the
// same four rows of counts (python/fixtures/results.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure
// replays two further sets of counts (python/fixtures/alternate-inputs.json),
// traced the same way in alternate-traces.json; refuse() turns away any set
// of counts the captions cannot state truthfully or the canvas has no room for.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const six = (x) => Number(x.toFixed(6));
const percent = (x) => `${(x * 100).toFixed(1)}%`;
const whole = (x) => `${Math.round(x * 100)}%`;
const points = (x) => (Math.abs(x) * 100).toFixed(1);

// overall from solution.py: what shipped.
export function overall(results, prompt) {
  let right = 0;
  let total = 0;
  for (const [name, , hits, count] of results) {
    if (name === prompt) { right += hits; total += count; }
  }
  if (total === 0) throw new Error(`prompt ${prompt} was run on no tickets`);
  return right / total;
}

// by_slice from solution.py: the accuracy of one prompt in each slice it was run on.
export function bySlice(results, prompt) {
  const counts = {};
  for (const [name, part, hits, count] of results) {
    if (name !== prompt) continue;
    counts[part] ??= [0, 0];
    counts[part][0] += hits;
    counts[part][1] += count;
  }
  const rates = {};
  for (const [part, [right, total]] of Object.entries(counts)) {
    if (total === 0) throw new Error(`prompt ${prompt} was run on no ${part} tickets`);
    rates[part] = right / total;
  }
  return rates;
}

// on_mix from solution.py: each slice's accuracy, weighted by its share of the mix.
export function onMix(results, prompt, mix) {
  if (Math.abs(Object.values(mix).reduce((sum, share) => sum + share, 0) - 1) > 1e-9) throw new Error('the shares of the mix must add up to 1');
  const rates = bySlice(results, prompt);
  let accuracy = 0;
  for (const [part, share] of Object.entries(mix)) {
    if (!(part in rates)) throw new Error(`prompt ${prompt} was not run on ${part} tickets`);
    accuracy += share * rates[part];
  }
  return accuracy;
}

// pooled_mix from practice_answer.py: the share of each slice among all the tickets.
export function pooledMix(results) {
  const counts = {};
  let everything = 0;
  for (const [, part, , count] of results) {
    counts[part] = (counts[part] ?? 0) + count;
    everything += count;
  }
  if (everything === 0) throw new Error('there are no tickets to take a mix from');
  return Object.fromEntries(Object.entries(counts).map(([part, count]) => [part, count / everything]));
}

const rounded = (record) => Object.fromEntries(Object.entries(record).map(([key, value]) => [key, six(value)]));

export function buildTrace(data) {
  const { results, mix } = data;
  const pooled = pooledMix(results);
  const trace = {
    rows: results,
    mix,
    prompts: data.prompts.map((name) => {
      const runOn = {};
      for (const [prompt, part, , count] of results) {
        if (prompt === name) runOn[part] = (runOn[part] ?? 0) + count;
      }
      const tickets = Object.values(runOn).reduce((sum, count) => sum + count, 0);
      return { name, overall: six(overall(results, name)), slices: rounded(bySlice(results, name)),
        sample: Object.fromEntries(Object.entries(runOn).map(([part, count]) => [part, six(count / tickets)])), tickets,
        onMix: six(onMix(results, name, mix)), onPooled: six(onMix(results, name, pooled)) };
    }),
    practice: { pooled: rounded(pooled) },
  };
  refuse(trace);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two runs, the totals that
// shipped, the slices, the samples, the common mix, the verdict, and the
// practice variation.
const DURATION = { intro: 3.2, overall: 3.6, slices: 4.4, samples: 4.0, mix: 3.8, verdict: 3.4, practice: 3.6 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [a, b] = trace.prompts;
  const parts = Object.keys(a.slices);
  const right = (prompt) => trace.rows.filter(([name]) => name === prompt.name).reduce((sum, row) => sum + row[2], 0);
  const mixText = Object.entries(trace.mix).map(([part, share]) => `${whole(share)} ${part}`).join(' and ');
  const pooled = trace.practice.pooled;
  push('intro', `Two prompts for the same router. Prompt ${a.name} was run on ${a.tickets} tickets and got ${right(a)} right. Prompt ${b.name} was run on ${b.tickets} other tickets and got ${right(b)} right.`);
  push('overall', `What shipped compared those totals: ${a.name} ${percent(a.overall)}, ${b.name} ${percent(b.overall)}. ${b.name} looks better by ${points(b.overall - a.overall)} points, so ${b.name} shipped.`);
  push('slices', `Now split the tickets by kind. ${parts.map((part) => `On ${part} tickets ${a.name} is right ${percent(a.slices[part])} of the time and ${b.name} ${percent(b.slices[part])}.`).join(' ')} ${a.name} is better at both.`);
  const easy = parts.reduce((best, part) => (a.slices[part] > a.slices[best] ? part : best), parts[0]);      // the slice both prompts find easier
  push('samples', `The totals mislead because the samples differ. ${a.name} was run on ${whole(a.sample[easy])} ${easy} tickets, which are easy, and ${b.name} on ${whole(b.sample[easy])}. So the total of ${b.name} is mostly easy tickets.`);
  push('mix', `Put both prompts on the same mix, ${mixText} as in real traffic: ${a.name} scores ${percent(a.onMix)} and ${b.name} ${percent(b.onMix)}.`);
  push('verdict', `${a.name} is ahead by ${points(a.onMix - b.onMix)} points on this mix, and on any other, because it is ahead by that much in every slice. The ${points(b.overall - a.overall)} points for ${b.name} came from the samples, not from the prompt.`);
  push('practice', `Practice variation: when the real mix is not known, take it from all ${a.tickets + b.tickets} tickets that were run. That pooled mix is ${whole(pooled[parts[0]])} ${parts[0]}, and on it ${a.name} scores ${percent(a.onPooled)} and ${b.name} ${percent(b.onPooled)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the titles of the three charts drop in and their axes draw across; each bar grows up from
// its axis with its value riding the top; the strips sweep out from the left, one per prompt; for the common mix,
// each slice's bar of each prompt, scaled by the share of its slice in the mix, flies over to the third chart and
// stacks into the bar there; for the verdict, the top of each bar of A is carried over to B's bar and measured down
// to it, the same gap in each slice and on the mix; for the practice, an amber ring closes in on both strips, all the
// tickets the pooled mix is taken from; the lines drop into place.
export const DROP = 8, CLOSE_IN = 6, LIFT = 80;

// The drawable state at `elapsed` seconds: how far each group of bars has
// grown, how much of the samples is drawn, which verdicts are written, and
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
  const parts = Object.keys(trace.prompts[0].slices);
  const mix = state('mix', 0.4, 1.5);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, prompts: trace.prompts, parts, mix: trace.mix, pooled: trace.practice.pooled,
    grow: { overall: state('overall', 0.4, 0.8), slices: parts.map((part, index) => state('slices', 0.4 + index * 1.4, 0.8)), mix },
    samples: state('samples', 0.5, 0.6),
    verdicts: { overall: state('overall', 1.6, 0.4), slices: state('slices', 0.4 + parts.length * 1.4, 0.4), mix: state('verdict', 0.5, 0.5) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), finished,
    // The motion: the charts set up, the strips sweeping, the pieces of the common mix flying in one slice after the
    // other, its values, the gaps measured for the verdict, and the ring of the practice.
    setup: { titles: [0, 1, 2].map((index) => state('intro', 0.2 + index * 0.3, 0.4)), axes: [0, 1, 2].map((index) => state('intro', 0.3 + index * 0.3, 0.6)), key: state('intro', 1.5, 0.5) },
    sweep: trace.prompts.map((prompt, index) => state('samples', 0.5 + index * 0.8, 1.0)),
    build: parts.map((part, index) => ramp(mix, index / parts.length, 1 / parts.length)),
    mixValue: state('mix', 1.9, 0.4),
    gaps: [...parts, 'mix'].map((part, index) => state('verdict', 0.9 + index * 0.5, 0.6)), gapsGone: state('verdict', 2.8, 0.4),
    pooledRing: { close: state('practice', 0.5, 0.5), gone: state('practice', 2.7, 0.4) } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const PROMPT_TINT = ['#8696b8', '#b78cff'];           // one neutral colour per prompt
const SLICE_TINT = ['#5fd4d0', '#d98ec2'];            // one neutral colour per slice
export const COLOR = { ink: INK, dim: DIM, line: LINE, green: GREEN, amber: AMBER, prompt: PROMPT_TINT, slice: SLICE_TINT };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const BASE_Y = 268, FULL_H = 172, BAR_W = 42;        // a bar of 100% is FULL_H tall
export const PANEL_X = [28, 322, 642];
export const STRIP_X = 120, STRIP_W = 420, STRIP_Y = [352, 374], STRIP_H = 15;
export const AXIS_W = [236, 280, 230];
export const overallX = (index) => PANEL_X[0] + 52 + index * 76;
export const sliceX = (group, index) => PANEL_X[1] + 20 + group * 140 + index * 50;
export const mixX = (index) => PANEL_X[2] + 52 + index * 76;
// The ring of the practice: around both strips.
export const POOL = { x: STRIP_X - 4, y: STRIP_Y[0] - 4, w: STRIP_W + 8, h: STRIP_Y[1] + STRIP_H - STRIP_Y[0] + 8 };
const fall = (p) => DROP * (1 - ease(p));

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// A bar that grows up from the axis, its value riding the top once it is shown; the name of the prompt below.
function bar(ctx, x, value, grow, tint, name, shown = ramp(grow, 0.5, 0.5), drop = 0) {
  if (grow <= 0) return;
  const height = value * FULL_H * ease(grow);
  ctx.fillStyle = tint;
  ctx.fillRect(x, BASE_Y - height, BAR_W, height);
  under(ctx, name, x, ramp(grow, 0, 0.4));
  if (shown > 0) {
    ctx.globalAlpha = shown;
    label(ctx, percent(value), x + BAR_W / 2, BASE_Y - height - 7 - drop, INK, 10.5, 'center');
    ctx.globalAlpha = 1;
  }
}

function under(ctx, name, x, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  label(ctx, name, x + BAR_W / 2, BASE_Y + 16, INK, 12, 'center');
  ctx.globalAlpha = 1;
}

function axis(ctx, x, width, share = 1) {
  if (share <= 0) return;
  ctx.strokeStyle = LINE;
  ctx.beginPath(); ctx.moveTo(x, BASE_Y + 0.5); ctx.lineTo(x + width * share, BASE_Y + 0.5); ctx.stroke();
}

// The gap between two bars, measured: the top of the taller bar carried over to the right of the shorter one, then a
// line down to the shorter one's top.
function gap(ctx, tall, short, p, gone) {
  if (p <= 0 || gone >= 1) return;
  const high = BASE_Y - tall.h, low = BASE_Y - short.h;
  const right = Math.max(tall.x, short.x) + BAR_W + 5;
  const across = ease(ramp(p, 0, 0.5)), down = ease(ramp(p, 0.5, 0.5));
  ctx.globalAlpha = 1 - gone;
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(tall.x + BAR_W, high); ctx.lineTo(lerp(tall.x + BAR_W, right, across), high); ctx.stroke();
  if (down > 0) { ctx.beginPath(); ctx.moveTo(right, high); ctx.lineTo(right, lerp(high, low, down)); ctx.stroke(); }
  if (down >= 1) { ctx.beginPath(); ctx.moveTo(short.x + BAR_W, low); ctx.lineTo(right, low); ctx.stroke(); }
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'the same two prompts, compared three ways', LEFT, 36, INK, 13);
  const [a, b] = scene.prompts;
  const say = (alpha, text, x, y, color, size = 10.5) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size);
    ctx.globalAlpha = 1;
  };
  const { titles, axes, key } = scene.setup;

  // Everything at once: what shipped.
  say(titles[0], 'everything at once (what shipped)', PANEL_X[0], 66 - fall(titles[0]), DIM);
  axis(ctx, PANEL_X[0], AXIS_W[0], ease(axes[0]));
  [a, b].forEach((prompt, index) => bar(ctx, overallX(index), prompt.overall, scene.grow.overall, PROMPT_TINT[index], prompt.name));
  say(scene.verdicts.overall, `${b.name} ahead by ${points(b.overall - a.overall)} points`, PANEL_X[0], BASE_Y + 40 - fall(scene.verdicts.overall), AMBER);

  // Slice by slice.
  say(titles[1], 'slice by slice', PANEL_X[1], 66 - fall(titles[1]), DIM);
  axis(ctx, PANEL_X[1], AXIS_W[1], ease(axes[1]));
  scene.parts.forEach((part, group) => {
    const x = sliceX(group, 0);
    [a, b].forEach((prompt, index) => bar(ctx, sliceX(group, index), prompt.slices[part], scene.grow.slices[group], PROMPT_TINT[index], prompt.name));
    say(ramp(scene.grow.slices[group], 0, 0.4), part, x + 46, BASE_Y + 32, SLICE_TINT[group % SLICE_TINT.length]);
  });
  say(scene.verdicts.slices, `${a.name} ahead by ${points(a.slices[scene.parts[0]] - b.slices[scene.parts[0]])} points in both`, PANEL_X[1], BASE_Y + 54 - fall(scene.verdicts.slices), GREEN);

  // On one common mix: each slice's bar, scaled by the share of its slice, flies over and stacks into the bar.
  say(titles[2], `on one mix: ${Object.entries(scene.mix).map(([part, share]) => `${whole(share)} ${part}`).join(', ')}`, PANEL_X[2], 66 - fall(titles[2]), DIM);
  axis(ctx, PANEL_X[2], AXIS_W[2], ease(axes[2]));
  [a, b].forEach((prompt, index) => {
    const x = mixX(index);
    if (scene.grow.mix >= 1) { bar(ctx, x, prompt.onMix, 1, PROMPT_TINT[index], prompt.name, scene.mixValue, fall(scene.mixValue)); return; }
    if (scene.grow.mix <= 0) return;
    under(ctx, prompt.name, x, ramp(scene.grow.mix, 0, 0.2));
    let below = 0;
    scene.parts.forEach((part, group) => {
      const height = scene.mix[part] * prompt.slices[part] * FULL_H;
      const p = scene.build[group];
      ctx.fillStyle = PROMPT_TINT[index];
      if (p >= 1) ctx.fillRect(x, BASE_Y - below - height, BAR_W, height);
      else if (p > 0) {
        const q = ease(p);
        const left = lerp(sliceX(group, index), x, q);
        const bottom = lerp(BASE_Y, BASE_Y - below, q) - LIFT * Math.sin(Math.PI * q);
        ctx.fillRect(left, bottom - height, BAR_W, height);
        ctx.strokeStyle = INK;
        ctx.strokeRect(left + 0.5, bottom - height + 0.5, BAR_W - 1, height - 1);
      }
      below += height;
    });
  });
  say(scene.verdicts.mix, `${a.name} ahead by ${points(a.onMix - b.onMix)} points`, PANEL_X[2], BASE_Y + 40 - fall(scene.verdicts.mix), GREEN);

  // The verdict: the same gap in each slice and on the mix.
  const pairs = [...scene.parts.map((part, group) => [a.slices[part], b.slices[part], sliceX(group, 0), sliceX(group, 1)]), [a.onMix, b.onMix, mixX(0), mixX(1)]];
  pairs.forEach(([first, second, firstX, secondX], index) => {
    const one = { x: firstX, h: first * FULL_H }, other = { x: secondX, h: second * FULL_H };
    gap(ctx, first >= second ? one : other, first >= second ? other : one, scene.gaps[index], scene.gapsGone);
  });

  // The tickets each prompt was run on: each strip sweeps out from the left.
  if (scene.samples > 0) {
    ctx.globalAlpha = scene.samples;
    label(ctx, 'run on', LEFT, STRIP_Y[0] - 8 - fall(scene.samples));
    [a, b].forEach((prompt, row) => {
      ctx.globalAlpha = scene.samples;
      label(ctx, prompt.name, LEFT + 68, STRIP_Y[row] + 12 - fall(scene.samples), INK, 12);
      const reach = STRIP_X + STRIP_W * ease(scene.sweep[row]);
      let x = STRIP_X;
      scene.parts.forEach((part, index) => {
        const width = prompt.sample[part] * STRIP_W;
        const shown = Math.min(width - 2, reach - x);
        if (shown > 0) {
          ctx.globalAlpha = scene.samples * 0.3;
          ctx.fillStyle = SLICE_TINT[index % SLICE_TINT.length];
          ctx.fillRect(x, STRIP_Y[row], shown, STRIP_H);
        }
        // A label fades in over the 50 px the sweep covers past its start, or over what is left of the strip, so each
        // stands whole once the strip is drawn.
        const written = scene.samples * clamp01((reach - x - 6) / Math.min(50, STRIP_X + STRIP_W - x - 6));
        if (written > 0) {
          ctx.globalAlpha = written;
          label(ctx, `${part} ${whole(prompt.sample[part])}`, x + 6, STRIP_Y[row] + 11.5, INK);
        }
        x += width;
      });
    });
    ctx.globalAlpha = 1;
  }
  // The practice: a ring closes in on both strips, all the tickets the pooled mix is taken from, and leaves.
  const { close, gone } = scene.pooledRing;
  if (close > 0 && gone < 1) {
    const out = CLOSE_IN * (1 - ease(close));
    ctx.globalAlpha = 1 - gone;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(POOL.x - out, POOL.y - out, POOL.w + 2 * out, POOL.h + 2 * out);
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  say(scene.practice, `practice: on the pooled mix of all ${a.tickets + b.tickets} tickets (${Object.entries(scene.pooled).map(([part, share]) => `${whole(share)} ${part}`).join(', ')}): ${a.name} ${percent(a.onPooled)}, ${b.name} ${percent(b.onPooled)}`, LEFT, 414 - fall(scene.practice), AMBER);

  // The key.
  if (key > 0) {
    const lift = fall(key);
    ctx.globalAlpha = key;
    ctx.fillStyle = PROMPT_TINT[0]; ctx.fillRect(LEFT, 431 - lift, 16, 12);
    ctx.fillStyle = PROMPT_TINT[1]; ctx.fillRect(LEFT + 150, 431 - lift, 16, 12);
    label(ctx, `prompt ${a.name}`, LEFT + 24, 441 - lift);
    label(ctx, `prompt ${b.name}`, LEFT + 174, 441 - lift);
    label(ctx, 'a bar is the share of tickets the prompt got right', LEFT + 300, 441 - lift);
    label(ctx, 'a strip shows which kinds of ticket a prompt was run on: the two samples are not alike', LEFT, 465 - lift);
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ limits

// The captions state what the lesson's counts show, and the canvas has room for so much: refuse() turns away, with the
// reason, any set of counts the figure cannot draw truthfully. Two prompts, named so that a sentence can open with the
// name and the name fits left of its strip, both run on the same two kinds of ticket, with no rows of any other prompt;
// whole tickets; a mix over the two kinds in the order they are drawn, each with a share above none; the second prompt
// ahead overall, and the first ahead on both kinds by one gap, large enough that the measure across it clears the value
// on the second prompt's bar; the second prompt's sample mostly the easy kind; every percentage the figure writes exact
// to a tenth and every share a whole percent, so each difference it prints is the difference of the values it prints;
// and in each strip, room to write each kind's label. Then the rest needs no check of its own: with one gap on both
// kinds, the easy kind is the same for both prompts, and the second can be ahead overall only if its sample holds more
// of it than the first's, so the key's "the two samples are not alike" holds; kinds of at most eight letters keep the
// third chart's title on the canvas; and with names of three characters, kinds of eight letters and every number at its
// longest, no caption reads faster than 53 characters a second while each prompt is run on fewer than a million
// tickets.
export const EM = 0.62;                      // a character of the monospace fonts the figure names is at most this wide
const exact = (value, scale) => Math.abs(value * scale - Math.round(value * scale)) < 1e-6;
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

function refuse(trace) {
  const fail = (why) => { throw new Error(`these counts cannot be drawn truthfully: ${why}`); };
  const { rows, mix, prompts } = trace;
  if (prompts.length !== 2) fail(`${many(prompts.length, 'prompt is', 'prompts are')} compared: the captions compare two`);
  const odd = prompts.find(({ name }) => !/^[A-Z][A-Za-z0-9]{0,2}$/.test(name));
  if (odd) fail(`the name ${JSON.stringify(odd.name)} is not a capital letter and up to two more letters or digits: the captions open sentences with it, and a longer one runs into its strip`);
  const [a, b] = prompts;
  const stranger = rows.find(([name]) => name !== a.name && name !== b.name);
  if (stranger) fail(`a row is of prompt ${stranger[0]}, which is not compared: the pooled mix would count tickets the captions leave out`);
  const parts = Object.keys(a.slices);
  const others = Object.keys(b.slices);
  if (parts.length !== 2 || others.length !== 2 || !others.every((part) => parts.includes(part))) fail(`${a.name} was run on ${parts.join(' and ')} tickets and ${b.name} on ${others.join(' and ')}: the captions compare both prompts on the same two kinds`);
  const kind = parts.find((part) => !/^[a-z]{1,8}$/.test(part));
  if (kind !== undefined) fail(`the kind ${JSON.stringify(kind)} is not one to eight small letters: a longer one pushes the third chart's title off the canvas`);
  const count = rows.find(([, , hits, run]) => !(Number.isInteger(hits) && Number.isInteger(run) && hits >= 0 && hits <= run));
  if (count) fail(`the row ${count.join(' ')} does not count whole tickets, no more of them right than were run`);
  const order = Object.keys(mix);
  if (order.length !== 2 || order[0] !== parts[0] || order[1] !== parts[1]) fail(`the mix names ${order.join(' and ')}: the third chart stacks ${parts.join(' and ')}, in that order`);
  const empty = order.find((part) => !(mix[part] > 0));
  if (empty !== undefined) fail(`the mix gives ${empty} tickets a share of ${mix[empty]}: the third chart stacks a piece of each bar for each kind`);
  if (b.overall <= a.overall) fail(`${b.name} scores ${b.overall} overall and ${a.name} ${a.overall}: the captions say ${b.name} looks better overall and shipped`);
  const behind = parts.find((part) => a.slices[part] <= b.slices[part]);
  if (behind !== undefined) fail(`${a.name} is not ahead of ${b.name} on ${behind} tickets: the captions say it is better at both`);
  const gaps = parts.map((part) => Math.round((a.slices[part] - b.slices[part]) * 1000));
  if (gaps[0] !== gaps[1]) fail(`${a.name} is ahead by ${gaps[0] / 10} points on ${parts[0]} tickets and by ${gaps[1] / 10} on ${parts[1]}: the verdict says it is ahead by the same on every mix`);
  // The measure across the gap runs at the top of the first prompt's bar, over the value riding the second's: half its
  // line, the value's 7 px above its bar and its height, and 1.2 px between them.
  const drawn = (a.slices[parts[0]] - b.slices[parts[0]]) * FULL_H;
  const needs = 0.75 + 7 + 0.78 * 10.5 + 1.2;
  if (drawn < needs) fail(`${a.name} is ahead by only ${gaps[0] / 10} points, ${drawn.toFixed(1)} px: the measure across the gap clears the value on ${b.name}'s bar only from ${needs.toFixed(1)}`);
  const easy = parts.reduce((best, part) => (a.slices[part] > a.slices[best] ? part : best), parts[0]);
  if (b.sample[easy] <= 0.5) fail(`${b.name} was run on ${whole(b.sample[easy])} ${easy} tickets: the captions say its total is mostly easy tickets`);
  const written = [[`${a.name} overall`, a.overall], [`${b.name} overall`, b.overall],
    ...parts.flatMap((part) => [[`${a.name} on ${part}`, a.slices[part]], [`${b.name} on ${part}`, b.slices[part]]]),
    [`${a.name} on the mix`, a.onMix], [`${b.name} on the mix`, b.onMix], [`${a.name} on the pooled mix`, a.onPooled], [`${b.name} on the pooled mix`, b.onPooled]];
  const rough = written.find(([, value]) => !exact(value, 1000));
  if (rough) fail(`${rough[0]} is ${rough[1]}: the figure writes it to a tenth of a percent, so each difference it prints is the difference of the values it prints`);
  const shares = [...prompts.flatMap((prompt) => parts.map((part) => [`${prompt.name}'s share of ${part}`, prompt.sample[part]])),
    ...order.map((part) => [`the mix's share of ${part}`, mix[part]]), ...parts.map((part) => [`the pooled share of ${part}`, trace.practice.pooled[part]])];
  const ragged = shares.find(([, value]) => !exact(value, 100));
  if (ragged) fail(`${ragged[0]} is ${ragged[1]}: the figure writes it as a whole percent`);
  for (const prompt of prompts) {
    for (const part of parts) {
      const text = `${part} ${whole(prompt.sample[part])}`;
      const room = prompt.sample[part] * STRIP_W;
      const needs = 6 + text.length * 10.5 * EM + 2;
      if (needs > room) fail(`"${text}" on the strip of ${prompt.name} needs ${needs.toFixed(1)} px and its part of the strip is ${room.toFixed(1)}: the share is too small to write`);
    }
  }
}
