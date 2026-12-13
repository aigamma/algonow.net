function same(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function buildTrace({ evidence, claims }) {
  return claims.map(([ref, ...fact]) => {
    if (!Object.hasOwn(evidence, ref)) return 'unknown';
    return same(evidence[ref], fact) ? 'supported' : 'mismatch';
  });
}

export function makeTimeline({ claims, evidence }, trace) {
  const beats = [];
  const captions = [
    'Oak, resolved and 30 all occur together in r1.',
    'The count is right for Elm. The claim assigns it to Oak.',
    'Opening a ticket and resolving one are different events.',
    'There is no r4. Keep its verdict separate from a contradiction.',
  ];
  claims.forEach(([ref, ...fact], i) => {
    const row = evidence[ref];
    beats.push({ ref, fact, caption: 'Claim ' + (i + 1) + ' cites ' + ref + '. Which fields must agree?' });
    beats.push({ ref, fact, row, verdict: trace[i], caption: captions[i] });
  });
  const [ref, ...fact] = claims.at(-1);
  const other = Object.keys(evidence).find(id => same(evidence[id], fact));
  if (other) beats.push({ ref, fact, row: evidence[other], other, verdict: 'wrong citation',
    caption: 'Practice finds the complete fact in ' + other + '. This gives a reviewer a lead. The citation still fails.' });
  return sequence(beats);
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
  label(ctx, 24, 42, 'Cited record    /    ' + s.ref, ink, 23);
  const cols = ['Project', 'Metric', 'Tickets'];
  label(ctx, 24, 141, 'Claim', ink, 19);
  label(ctx, 24, 217, s.other ? 'Found ' + s.other : 'Source', muted, 19);
  cols.forEach((name, i) => {
    const x = 145 + 172 * i;
    label(ctx, x + 80, 88, name, muted, 18, 'center');
    rect(ctx, x, 103, 160, 58, '#263852');
    label(ctx, x + 80, 140, s.fact[i], ink, 21, 'center');
    const color = !s.row ? muted : s.row[i] === s.fact[i] ? teal : orange;
    rect(ctx, x, 180, 160, 58, '#263852');
    if (s.row) rect(ctx, x, 234, 160 * s.progress, 4, color);
    label(ctx, x + 80, 217, s.row ? s.row[i] : s.verdict ? 'missing' : '?', color, 21, 'center');
  });
  const outcome = !s.verdict ? muted : s.verdict === 'supported' ? teal : orange;
  label(ctx, 24, 303, s.other ? 'Practice' : 'Verdict', muted, 21);
  label(ctx, 643, 303, s.verdict || 'Look up ' + s.ref, outcome, 23, 'right');
}
