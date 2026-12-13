export function buildTrace({ rows, limit }) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('Invalid page size');
  let total = 0;
  const trace = [];
  for (let offset = 0; ; offset += limit) {
    const page = rows.slice(offset, offset + limit);
    for (const [, cents] of page) total += cents;
    const done = page.length < limit;
    trace.push({ offset, ids: page.map(row => row[0]), total, done });
    if (done) return trace;
  }
}

export function makeTimeline({ rows, receipt }, trace) {
  const beats = [{ caption: 'The independent receipt says 50 cents. Read at most two rows per call.', total: 0, visible: 0 }];
  let n = 0;
  for (const page of trace) {
    const offset = page.offset;
    beats.push({ offset, total: beats.at(-1).total, visible: n, caption: page.done
      ? 'Offset four returns no rows. This is the first short page.' : 'Read two rows starting at offset ' + offset + '.' });
    for (const key of page.ids) {
      const cents = rows[n][1];
      const prev = beats.at(-1).total;
      n += 1;
      beats.push({ offset, total: prev + cents, prev, visible: n,
        caption: 'Add ' + key + ' for ' + cents + ' cents. The total is ' + (prev + cents) +
          (n === rows.length ? ' cents. A full page leaves the next row unknown.' : ' cents.') });
    }
  }
  beats.push({ total: trace.at(-1).total, visible: n, caption: 'Now compare. The complete export and receipt agree at 50 cents.' });
  const copy = rows.map(row => [...row]);
  copy[3] = copy[1];
  const seen = new Set();
  let repeated;
  for (const [id] of copy) {
    if (seen.has(id)) { repeated = id; break; }
    seen.add(id);
  }
  beats.push({ rows: copy, total: copy.reduce((a, r) => a + r[1], 0), visible: n, repeated,
    caption: 'Practice replaces D with B. The same amount passes. The second B fails the ID check.' });
  return sequence(beats.map(beat => ({ rows, receipt, ...beat })));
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
  label(ctx, 28, 41, s.repeated ? 'Practice    /    check each row ID' : 'Usage export    /    two rows per call', ink, 23);
  for (let i = 0; i < 3; i++) {
    const x = 28 + i * 213;
    const active = i * 2 === s.offset;
    label(ctx, x, 85, 'Offset ' + i * 2, active ? teal : muted, 18);
    rect(ctx, x, 100, 196, 102, active ? '#304d6f' : '#233550');
    for (let j = 0; j < 2; j++) {
      const index = i * 2 + j;
      if (index >= s.visible) continue;
      const [k, value] = s.rows[index];
      const color = s.repeated === k ? orange : ink;
      label(ctx, x + 16, 140 + 43 * j, k, color);
      label(ctx, x + 178, 140 + 43 * j, value + '¢', color, 22, 'right');
    }
    if (i === 2 && s.beatIndex >= 7) label(ctx, x + 98, 161, 'Empty', muted, 20, 'center');
  }
  const start = s.prev ?? s.total;
  const v = start + (s.total - start) * s.progress;
  for (const [i, name] of ['Read', 'Receipt'].entries()) {
    const y = 230 + 52 * i;
    label(ctx, 28, y + 24, name, muted);
    rect(ctx, 144, y, 418, 32, '#233550');
    rect(ctx, 144, y, 418 * (i ? 1 : v / s.receipt), 32, i ? '#8cbcff' : s.repeated ? orange : teal);
    label(ctx, 650, y + 24, (i ? s.receipt : s.total) + '¢', ink, 22, 'right');
  }
}
