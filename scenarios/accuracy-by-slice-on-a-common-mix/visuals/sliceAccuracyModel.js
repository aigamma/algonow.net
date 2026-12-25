// The lesson's animation, without a DOM: the same overall, by_slice, and
// on_mix as solution.py (and the practice answer's pooled_mix), run on the
// same four rows of counts (python/fixtures/results.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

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
  return {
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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, prompts: trace.prompts, parts, mix: trace.mix, pooled: trace.practice.pooled,
    grow: { overall: state('overall', 0.4, 0.8), slices: parts.map((part, index) => state('slices', 0.4 + index * 1.4, 0.8)), mix: state('mix', 0.5, 0.8) },
    samples: state('samples', 0.5, 0.6),
    verdicts: { overall: state('overall', 1.6, 0.4), slices: state('slices', 0.4 + parts.length * 1.4, 0.4), mix: state('verdict', 0.5, 0.5) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const PROMPT_TINT = ['#8696b8', '#b78cff'];           // one neutral colour per prompt
const SLICE_TINT = ['#5fd4d0', '#d98ec2'];            // one neutral colour per slice
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
const BASE_Y = 268, FULL_H = 172, BAR_W = 42;        // a bar of 100% is FULL_H tall
const PANEL_X = [28, 322, 642];
const STRIP_X = 120, STRIP_W = 420, STRIP_Y = [352, 374], STRIP_H = 15;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function bar(ctx, x, value, grow, tint, name) {
  if (grow <= 0) return;
  const height = value * FULL_H * grow;
  ctx.fillStyle = tint;
  ctx.fillRect(x, BASE_Y - height, BAR_W, height);
  label(ctx, name, x + BAR_W / 2, BASE_Y + 16, INK, 12, 'center');
  if (grow >= 1) label(ctx, percent(value), x + BAR_W / 2, BASE_Y - height - 7, INK, 10.5, 'center');
}

function axis(ctx, x, width) {
  ctx.strokeStyle = LINE;
  ctx.beginPath(); ctx.moveTo(x, BASE_Y + 0.5); ctx.lineTo(x + width, BASE_Y + 0.5); ctx.stroke();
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

  // Everything at once: what shipped.
  label(ctx, 'everything at once (what shipped)', PANEL_X[0], 66);
  axis(ctx, PANEL_X[0], 236);
  [a, b].forEach((prompt, index) => bar(ctx, PANEL_X[0] + 52 + index * 76, prompt.overall, scene.grow.overall, PROMPT_TINT[index], prompt.name));
  say(scene.verdicts.overall, `${b.name} ahead by ${points(b.overall - a.overall)} points`, PANEL_X[0], BASE_Y + 40, AMBER);

  // Slice by slice.
  label(ctx, 'slice by slice', PANEL_X[1], 66);
  axis(ctx, PANEL_X[1], 280);
  scene.parts.forEach((part, group) => {
    const x = PANEL_X[1] + 20 + group * 140;
    [a, b].forEach((prompt, index) => bar(ctx, x + index * 50, prompt.slices[part], scene.grow.slices[group], PROMPT_TINT[index], prompt.name));
    if (scene.grow.slices[group] > 0) label(ctx, part, x + 46, BASE_Y + 32, SLICE_TINT[group % SLICE_TINT.length], 10.5, 'center');
  });
  say(scene.verdicts.slices, `${a.name} ahead by ${points(a.slices[scene.parts[0]] - b.slices[scene.parts[0]])} points in both`, PANEL_X[1], BASE_Y + 54, GREEN);

  // On one common mix.
  label(ctx, `on one mix: ${Object.entries(scene.mix).map(([part, share]) => `${whole(share)} ${part}`).join(', ')}`, PANEL_X[2], 66);
  axis(ctx, PANEL_X[2], 230);
  [a, b].forEach((prompt, index) => bar(ctx, PANEL_X[2] + 52 + index * 76, prompt.onMix, scene.grow.mix, PROMPT_TINT[index], prompt.name));
  say(scene.verdicts.mix, `${a.name} ahead by ${points(a.onMix - b.onMix)} points`, PANEL_X[2], BASE_Y + 40, GREEN);

  // The tickets each prompt was run on.
  if (scene.samples > 0) {
    ctx.globalAlpha = scene.samples;
    label(ctx, 'run on', LEFT, STRIP_Y[0] - 8);
    [a, b].forEach((prompt, row) => {
      label(ctx, prompt.name, LEFT + 68, STRIP_Y[row] + 12, INK, 12);
      let x = STRIP_X;
      scene.parts.forEach((part, index) => {
        const width = prompt.sample[part] * STRIP_W;
        ctx.globalAlpha = scene.samples * 0.3;
        ctx.fillStyle = SLICE_TINT[index % SLICE_TINT.length];
        ctx.fillRect(x, STRIP_Y[row], width - 2, STRIP_H);
        ctx.globalAlpha = scene.samples;
        label(ctx, `${part} ${whole(prompt.sample[part])}`, x + 6, STRIP_Y[row] + 11.5, INK);
        x += width;
      });
    });
    ctx.globalAlpha = 1;
  }
  say(scene.practice, `practice: on the pooled mix of all ${a.tickets + b.tickets} tickets (${Object.entries(scene.pooled).map(([part, share]) => `${whole(share)} ${part}`).join(', ')}): ${a.name} ${percent(a.onPooled)}, ${b.name} ${percent(b.onPooled)}`, LEFT, 414, AMBER);

  // The key.
  ctx.fillStyle = PROMPT_TINT[0]; ctx.fillRect(LEFT, 431, 16, 12);
  ctx.fillStyle = PROMPT_TINT[1]; ctx.fillRect(LEFT + 150, 431, 16, 12);
  label(ctx, `prompt ${a.name}`, LEFT + 24, 441);
  label(ctx, `prompt ${b.name}`, LEFT + 174, 441);
  label(ctx, 'a bar is the share of tickets the prompt got right', LEFT + 300, 441);
  label(ctx, 'a strip shows which kinds of ticket a prompt was run on: the two samples are not alike', LEFT, 465);
  ctx.globalAlpha = 1;
}
