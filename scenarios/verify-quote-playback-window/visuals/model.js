export function buildTrace({ cue, clips }) {
  const [start, end] = cue;
  if (start >= end) throw new RangeError('Empty or reversed cue');
  return clips.map(([left, right]) => {
    if (left >= right) throw new RangeError('Empty or reversed clip');
    const overlap = Math.max(0, Math.min(end, right) - Math.max(start, left));
    return { overlap, status: overlap === 0 ? 'miss' : overlap === end - start ? 'whole' : 'partial' };
  });
}

export function makeTimeline({ cue, clips }, trace) {
  const beats = [{ caption: 'Hold the quotation still. Move only the clip that opens when a reader follows the citation.' }];
  clips.forEach((clip, i) => {
    const { status, overlap } = trace[i];
    beats.push({ clip, prev: clips[i - 1] ?? clip, status, overlap,
      caption: clip.join(' to ') + ' seconds. The listener hears ' + overlap + ' of the six seconds. Verdict: ' + status + '.' });
  });
  for (const i of [2, 3]) {
    const clip = clips[i];
    const status = clip[0] <= cue[0] - 1 ? 'whole' : 'no lead-in';
    beats.push({ clip, prev: beats.at(-1).clip, status, overlap: trace[i].overlap, practice: true,
      caption: 'Require one second before the quote. Starting at ' + clip[0] + ' leaves ' + (cue[0] - clip[0]) + ' seconds of context.' });
  }
  return sequence(beats.map(beat => ({ ...beat, cue })));
}

function sequence(beats) {
  return { beats, markers: beats.map((_, i) => i ? i * 3 + 0.55 : 0), duration: beats.length * 3 };
}

export function sceneAt(timeline, seconds) {
  const t = Math.max(0, Math.min(seconds, timeline.duration));
  const beatIndex = Math.min(timeline.beats.length - 1, Math.floor(t / 3));
  const progress = Math.min(1, (t - beatIndex * 3) / 0.55);
  return { ...timeline.beats[beatIndex], beatIndex, progress };
}

const ink = '#eef5ff', muted = '#abbcd6', teal = '#64e6cf', orange = '#ffb884';
function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function label(ctx, x, y, text, color = ink, size = 21, align = 'left') {
  ctx.font = '600 ' + size + 'px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(String(text), x, y);
}

export function drawScene(ctx, s) {
  rect(ctx, 0, 0, 680, 350, '#101c31');
  const x = t => 49 + t * 24;
  const [start, end] = s.cue;
  label(ctx, 26, 39, s.practice ? 'Practice    /    add a one-second lead-in' : 'One recording    /    seconds', ink, 22);
  for (let t = 0; t <= 24; t += 3) {
    rect(ctx, x(t), 86, 1, 160, '#344963');
    label(ctx, x(t), 75, t, muted, 17, 'center');
  }
  const bar = (a, b, y, c) => rect(ctx, x(a), y, 24 * (b - a), 40, c);
  if (s.practice) bar(start - 1, start, 105, orange);
  bar(start, end, 105, teal);
  label(ctx, x((start + end) / 2), 131, 'Quote', '#101c31', 20, 'center');
  if (!s.clip) {
    label(ctx, 26, 306, 'The sentence spans seconds 12 through 17.', muted);
    return;
  }
  const [a, b] = s.clip.map((v, i) => s.prev[i] + (v - s.prev[i]) * s.progress);
  bar(a, b, 183, '#46689a');
  const left = Math.max(a, start), right = Math.min(b, end);
  if (left < right) bar(left, right, 183, teal);
  label(ctx, x((a + b) / 2), 248, 'Clip', ink, 18, 'center');
  rect(ctx, 25, 272, 630, 55, '#233550');
  if (s.progress >= 0.999) {
    label(ctx, 43, 307, s.overlap + ' of 6 seconds heard', ink);
    label(ctx, 630, 307, s.status, s.status === 'whole' ? teal : orange, 22, 'right');
  }
}
