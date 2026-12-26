// The lesson's animation, without a DOM: the same mean, means_apart, shares,
// parts, psi, and names as solution.py (and the shares_by_name of the practice
// answer), run on the same counts (python/fixtures/lengths.json), recorded as
// a trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const sum = (values) => values.reduce((total, value) => total + value, 0);
const round6 = (value) => Math.round(1e6 * value) / 1e6;

// mean: every length counts as often as it occurs. `counts` is a list of [length, number of prompts].
export const mean = (counts) => sum(counts.map(([length, count]) => length * count)) / sum(counts.map(([, count]) => count));

// means_apart: what shipped, how far the live mean is from the training mean, as a share of the training mean.
export const meansApart = (expected, actual) => Math.abs(mean(actual) - mean(expected)) / mean(expected);

// shares: the share of the prompts in each bin; a length on an edge belongs to the bin that starts there.
export function shares(counts, edges) {
  const inBin = new Array(edges.length + 1).fill(0);
  for (const [length, count] of counts) inBin[edges.filter((edge) => length >= edge).length] += count;
  const total = sum(inBin);
  return inBin.map((count) => count / total);
}

// parts: what each bin adds to the index, the difference of its two shares times the logarithm of their ratio; an empty
// bin counts as the floor.
export const parts = (expected, actual, floor) => expected.map((share, index) => {
  const before = Math.max(share, floor);
  const now = Math.max(actual[index], floor);
  return (now - before) * Math.log(now / before);
});

// psi: the population stability index of two lists of shares.
export const psi = (expected, actual, floor) => sum(parts(expected, actual, floor));

// names: the bins in words.
export const names = (edges) => [`under ${edges[0]}`, ...edges.slice(1).map((high, index) => `${edges[index]} to ${high - 1}`), `${edges[edges.length - 1]} and up`];

// shares_by_name, from the practice answer: a name from either set is a bin, in the order of the alphabet, with a share
// of 0 where a set does not have it. `own` keeps to the names of the training data, as the practice file ships.
export function sharesByName(expected, actual, own = false) {
  const found = [...new Set([...expected, ...(own ? [] : actual)].map(([name]) => name))].sort();
  const shareOf = (counts, name) => (counts.find(([other]) => other === name)?.[1] ?? 0) / sum(counts.map(([, count]) => count));
  return [found, found.map((name) => shareOf(expected, name)), found.map((name) => shareOf(actual, name))];
}

export function buildTrace(data) {
  const { training, live, edges, meanLimit, psiLimit, floor, practice } = data;
  const before = shares(training, edges);
  const now = shares(live, edges);
  const apart = meansApart(training, live);
  const index = psi(before, now, floor);
  const [found, one, other] = sharesByName(practice.training, practice.live);
  const [, shippedOne, shippedOther] = sharesByName(practice.training, practice.live, true);
  return { sizes: [training, live].map((counts) => sum(counts.map(([, count]) => count))), means: [mean(training), mean(live)], apart: round6(apart), meanLimit, meanAlert: apart > meanLimit,
    bins: names(edges), training: before, live: now, parts: parts(before, now, floor).map(round6), psi: round6(index), psiLimit, psiAlert: index > psiLimit,
    practice: { names: found, training: one, live: other, parts: parts(one, other, floor).map(round6), psi: round6(psi(one, other, floor)), shipped: round6(psi(shippedOne, shippedOther, floor)) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two means, what shipped
// says, the shares of the training data, the shares of the live day, what
// each bin adds, the index, and the practice variation.
const DURATION = { means: 4.2, shipped: 4.0, training: 4.4, live: 4.6, parts: 4.8, index: 4.2, practice: 4.4 };

export const percent = (share, digits = 0) => `${(100 * share).toFixed(digits)}%`;
export const verdict = (alert) => (alert ? 'alert' : 'no alert');

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const last = trace.bins.length - 1;
  const top = trace.training.indexOf(Math.max(...trace.training));
  const added = trace.practice.names[trace.practice.training.indexOf(0)];
  push('means', `The mean length of the ${trace.sizes[0]} training prompts is ${trace.means[0].toFixed(1)} tokens, and the mean of the ${trace.sizes[1]} live prompts of one day is ${trace.means[1].toFixed(1)}.`);
  push('shipped', `As shipped, the two means are compared: they are ${percent(trace.apart, 1)} apart, and there is ${verdict(trace.meanAlert)} at ${percent(trace.meanLimit)}.`);
  push('training', `Bin by bin, the training data is a hill: ${percent(trace.training[0])} of the prompts are ${trace.bins[0]} tokens, ${percent(trace.training[top])} are ${trace.bins[top]}, and ${percent(trace.training[last])} are ${trace.bins[last]}.`);
  push('live', `The live day has two groups: ${percent(trace.live[0])} of its prompts are ${trace.bins[0]} tokens and ${percent(trace.live[last])} are ${trace.bins[last]}, and only ${percent(trace.live[top])} are ${trace.bins[top]}.`);
  push('parts', `Each bin adds the difference of its two shares times the logarithm of their ratio: ${trace.parts[0].toFixed(3)} for the first bin, ${trace.parts[top].toFixed(3)} for the middle one, and ${trace.parts[last].toFixed(3)} for the last.`);
  push('index', `The parts add up to a population stability index of ${trace.psi.toFixed(3)}: an ${verdict(trace.psiAlert)} at ${trace.psiLimit}, on a day that the mean let pass.`);
  push('practice', `Practice variation: the language of a prompt. A language that only the live data has, ${added}, is a bin too: the index is ${trace.practice.psi.toFixed(3)} where it was ${trace.practice.shipped.toFixed(3)}.`);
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
  const bins = trace.bins.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    trainingMean: state('means', 0.5, 0.5),
    liveMean: state('means', 2.0, 0.5),
    meanVerdict: state('shipped', 0.5, 0.5),
    // The bins whose bars have grown so far, for each set, and the bins whose part is shown.
    trainingBars: state('training', 0.5, 2.8) * bins,
    liveBars: state('live', 0.5, 2.8) * bins,
    parts: state('parts', 0.5, 3.0) * bins,
    shippedLine: state('index', 0.5, 0.5),
    ruleLine: state('index', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SLATE = '#8696b8', VIOLET = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X0 = 160, PX = 1.2, BIN_TOKENS = 100, BIN_W = BIN_TOKENS * PX, BAR_W = 44, BAR_LEFT = 12, BAR_GAP = 8, BASE = 300, SCALE = 400, MEAN_Y = 104, PART_Y = 330, PART_H = 10, PART_SCALE = 220;
export const xOfTokens = (tokens) => X0 + tokens * PX;
export const binLeft = (index) => X0 + index * BIN_W;
export const barX = (index, set) => binLeft(index) + BAR_LEFT + set * (BAR_W + BAR_GAP);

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
  const { trace } = scene;
  const bins = trace.bins.length;
  label(ctx, 'the lengths of the training prompts and of one live day: the two means, and the five bins', X_NAME, 30, INK, 13);
  label(ctx, 'a pair of bars is one bin: the share of the training prompts in it, and the share of the live prompts', X_NAME, 50, DIM);

  // The two means on one axis of tokens. The bins below stand on the same axis.
  label(ctx, 'the means', X_NAME, MEAN_Y - 8, DIM);
  ctx.fillStyle = DIM;
  ctx.fillRect(X0, MEAN_Y, bins * BIN_W, 1);
  for (let edge = 0; edge <= bins; edge += 1) {
    ctx.fillStyle = DIM;
    ctx.fillRect(binLeft(edge), MEAN_Y, 1, 4);
    label(ctx, edge === bins ? `${edge * BIN_TOKENS} tokens` : `${edge * BIN_TOKENS}`, binLeft(edge), MEAN_Y + 16, DIM, 9, 'center');
  }
  if (scene.trainingMean > 0) {
    ctx.globalAlpha = scene.trainingMean;
    ctx.fillStyle = SLATE;
    ctx.fillRect(xOfTokens(trace.means[0]) - 1, MEAN_Y - 14, 2, 14);
    label(ctx, `training ${trace.means[0].toFixed(1)}`, xOfTokens(trace.means[0]) - 8, MEAN_Y - 8, SLATE, 10.5, 'right');
    ctx.globalAlpha = 1;
  }
  if (scene.liveMean > 0) {
    ctx.globalAlpha = scene.liveMean;
    ctx.fillStyle = VIOLET;
    ctx.fillRect(xOfTokens(trace.means[1]) - 1, MEAN_Y - 14, 2, 14);
    label(ctx, `live ${trace.means[1].toFixed(1)}`, xOfTokens(trace.means[1]) + 8, MEAN_Y - 8, VIOLET);
    ctx.globalAlpha = 1;
  }
  say(scene.meanVerdict, `${percent(trace.apart, 1)} apart`, X_NAME, MEAN_Y + 8, RED);
  say(scene.meanVerdict, `${verdict(trace.meanAlert)} at ${percent(trace.meanLimit)}`, X_NAME, MEAN_Y + 22, RED);

  // The bins: a bar for each set, as high as its share.
  label(ctx, 'the shares', X_NAME, BASE - 60, DIM);
  ctx.fillStyle = DIM;
  ctx.fillRect(X0, BASE, bins * BIN_W, 1);
  trace.bins.forEach((name, index) => {
    label(ctx, name, binLeft(index) + BIN_W / 2, BASE + 16, DIM, 9.5, 'center');
    [[trace.training, scene.trainingBars, SLATE], [trace.live, scene.liveBars, VIOLET]].forEach(([set, grown, color], which) => {
      const appear = clamp01(grown - index);
      if (appear <= 0) return;
      const height = set[index] * SCALE * appear;
      ctx.fillStyle = color;
      ctx.fillRect(barX(index, which), BASE - height, BAR_W, height);
      say(appear, percent(set[index]), barX(index, which) + BAR_W / 2, BASE - height - 5, color, 9.5, 'center');
    });
    // What the bin adds to the index: a bar as wide as its part, and the part.
    const shown = clamp01(scene.parts - index);
    if (shown <= 0) return;
    const width = trace.parts[index] * PART_SCALE;
    ctx.globalAlpha = shown;
    ctx.fillStyle = GREEN;
    ctx.fillRect(binLeft(index) + (BIN_W - width) / 2, PART_Y, width, PART_H);
    label(ctx, trace.parts[index].toFixed(3), binLeft(index) + BIN_W / 2, PART_Y + 24, INK, 9.5, 'center');
    ctx.globalAlpha = 1;
  });
  label(ctx, 'adds to the index', X_NAME, PART_Y + 9, scene.parts > 0 ? GREEN : DIM);

  say(scene.shippedLine, `as shipped, by the mean: ${trace.means[0].toFixed(1)} and ${trace.means[1].toFixed(1)} tokens, ${percent(trace.apart, 1)} apart, ${verdict(trace.meanAlert)} at ${percent(trace.meanLimit)}`, X_NAME, 384, RED);
  say(scene.ruleLine, `bin by bin: the parts add up to a population stability index of ${trace.psi.toFixed(3)}, ${verdict(trace.psiAlert)} at ${trace.psiLimit}`, X_NAME, 402, GREEN);
  say(scene.practiceLine, `practice: a language that only the live data has is a bin too; the index is ${trace.practice.psi.toFixed(3)} where it was ${trace.practice.shipped.toFixed(3)}`, X_NAME, 420, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = SLATE; ctx.fillRect(x, 442, 26, 12);
  label(ctx, `training: ${trace.sizes[0]} prompts`, x + 34, 452);
  x += 220;
  ctx.fillStyle = VIOLET; ctx.fillRect(x, 442, 26, 12);
  label(ctx, `one live day: ${trace.sizes[1]} prompts`, x + 34, 452);
  x += 240;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 443, 26, PART_H);
  label(ctx, 'what a bin adds to the index', x + 34, 452);
  ctx.globalAlpha = 1;
}
