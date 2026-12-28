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
