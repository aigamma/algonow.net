export function buildTrace({ gateway, server }) {
  const balances = Object.create(null);
  const trace = [];
  for (const [log, delta] of [[gateway, 1], [server, -1]]) {
    for (const key of log) {
      balances[key] = (balances[key] ?? 0) + delta;
      trace.push({ ...balances });
    }
  }
  return trace;
}

export function makeTimeline(input, trace) {
  const { gateway, server } = input;
  const beats = [{ balance: {}, caption: 'Two logs. Four attempts in each. Watch what happens to A and B.' }];
  [...gateway, ...server].forEach((key, i) => {
    const incoming = i < gateway.length;
    const before = trace[i - 1] ?? {};
    const balance = trace[i];
    const caption = (incoming ? 'Gateway adds ' : 'Server subtracts ') + key +
      '. Its balance goes from ' + (before[key] ?? 0) + ' to ' + balance[key] + '.';
    beats.push({ caption, key, index: i, balance, before });
  });
  beats.push({ balance: trace.at(-1), caption: 'A and B cancel in the total. Each still needs investigation. C balances.' });
  return sequence(beats.map(beat => ({ ...beat, gateway, server })));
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
  for (const [i, log] of [s.gateway, s.server].entries()) {
    const y = 22 + 55 * i;
    label(ctx, 24, y + 29, i ? 'Server  −1' : 'Gateway  +1', i ? orange : teal);
    log.forEach((key, j) => {
      const n = i * s.gateway.length + j;
      const x = 205 + j * 115;
      const active = n === s.index;
      rect(ctx, x, y, 100, 43, active ? (i ? orange : teal) : '#263852');
      label(ctx, x + 50, y + 29, key, active ? '#101c31' : n < s.beatIndex ? muted : ink, 22, 'center');
    });
  }
  label(ctx, 24, 163, 'Balance by request', muted, 18);
  label(ctx, 645, 163, 'Gateway minus server', muted, 18, 'right');
  ['A', 'B', 'C'].forEach((key, i) => {
    const y = 185 + 53 * i;
    const n = s.balance[key] ?? 0;
    const was = s.before?.[key] ?? 0;
    const size = s.key === key ? was + (n - was) * s.progress : n;
    label(ctx, 30, y + 23, key, s.key === key ? teal : ink, 23);
    rect(ctx, 95, y, 490, 31, '#233550');
    rect(ctx, 340 + 112 * Math.min(size, 0), y, Math.abs(size) * 112, 31, size < 0 ? orange : teal);
    rect(ctx, 339, y - 3, 2, 37, ink);
    label(ctx, 645, y + 23, n > 0 ? '+' + n : n, n < 0 ? orange : n > 0 ? teal : ink, 23, 'right');
  });
}
