// Motion for the lesson figures: the timing and easing that every figure moves by.
//
// A lesson figure's scene is a function of time. sceneAt(seconds) says where
// each thing stands, and drawScene draws it there. These helpers turn a time
// into a progress from 0 to 1, and a progress into a place, the same way in
// every figure, so a reader learns one kind of motion: a thing starts slowly,
// moves, and settles where it belongs.

export const clamp01 = (value) => Math.max(0, Math.min(1, value));

// How far a motion that starts at `from` and lasts `duration` seconds has come at time `t`. A progress within a
// billionth of the start or the end is the start or the end, so that a thing that is drawn in its place has also
// arrived there, whatever the rounding of the times.
export const ramp = (t, from, duration) => {
  const p = clamp01((t - from) / duration);
  return p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p);
};

// Slow, then quick, then slow again (a cubic in and out).
export const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

export const lerp = (from, to, p) => from + (to - from) * p;

// The progress of the index-th of several motions that start `gap` seconds apart, each lasting `duration`.
export const stagger = (t, start, index, gap, duration) => ramp(t, start + index * gap, duration);

// A place on a way made of straight pieces through `points`, at progress p: the eased distance along the whole
// way, so the thing slows only at the start and at the end, and not at each turn.
export function along(points, p) {
  const lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let left = ease(clamp01(p)) * total;
  for (let index = 0; index < lengths.length; index += 1) {
    if (left <= lengths[index] || index === lengths.length - 1) {
      const share = lengths[index] ? clamp01(left / lengths[index]) : 1;
      return { x: lerp(points[index].x, points[index + 1].x, share), y: lerp(points[index].y, points[index + 1].y, share) };
    }
    left -= lengths[index];
  }
  return { ...points[points.length - 1] };
}

// The parts and the rings of a lesson figure, the same in every figure that uses them: a part comes DROP px into its
// place as it fades in, and a ring closes on what a step points at from CLOSE_IN px out in RING_CLOSE seconds, holds,
// and fades in RING_FADE seconds from RING_HOLD seconds after it came, so that it is gone 0.75 seconds after it came.
// They live here, and not in each figure, because a scenario page carries its whole Python package and stays under
// the 20 KB budget of a page chunk: code that every figure shares loads once, in a chunk of its own.
export const DROP = 8, CLOSE_IN = 6, RING_CLOSE = 0.3, RING_HOLD = 0.35, RING_FADE = 0.4;

// How far a part has come: all the way where the scene has no motion for it, so that a scene without motion draws
// the picture at rest.
export const got = (list, key) => list?.[key] ?? 1;

// How far a part still is from its place: DROP px before it comes, none once it is there.
export const away = (progress) => DROP * (1 - ease(progress));

// The rings of a scene that is `local` seconds into the beat of `kind`: the list, and the function that adds a ring
// to it. ring(spec, color, of, start) adds `spec` with its color, how far it has closed and how far it has gone,
// while the scene is in the beat of `of`, from `start` until it is gone.
export function ringsFor(kind, local) {
  const rings = [];
  const ring = (spec, color, of, start) => {
    if (of !== kind) return;
    const close = ramp(local, start, RING_CLOSE), gone = ramp(local, start + RING_HOLD, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  return [rings, ring];
}

// Draw the rings over the picture, each around the box [x, y, width, height] that boxOf gives for it: CLOSE_IN px out
// as it comes, closing in as it eases, at the strength it has left. The strength and the width of a line are set
// back after them.
export function drawRings(ctx, rings, boxOf) {
  for (const ring of rings) {
    const [x, y, wide, high] = boxOf(ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(x - out, y - out, wide + 2 * out, high + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
