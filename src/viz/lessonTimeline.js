// The clock of a worked lesson's figure, apart from React and the canvas so
// that tests can drive it (src/viz/LessonTimelineViz.jsx draws with it).
//
// A figure has one input or several. The first is the lesson's own: the input
// its text, its expected output, and its narration describe. Any others are
// further inputs that the same model replays, so that a reader who stays on
// the page sees the method work again on something new. Each run plays one
// input from its first second to its last and then rests, two minutes at the
// calm setting; when the rest is over the next run plays the next input, and
// after the last input the first again. With one input every run replays it.

// One tick. st is the loop's state: { elapsed, paused, rest, stopAtRest,
// instance }, instance being the index of the input on show. instances is the
// list of { timeline, sceneAt }. hold(st) is the length of a rest in ticks.
// Returns false when nothing more needs drawing: at the still setting the
// figure paints its finished picture once and stops.
export function tickTimeline(st, instances, stepMs, hold) {
  if (st.paused) return !st.stopAtRest;
  const { timeline } = instances[st.instance];
  if (st.elapsed < timeline.duration) {
    st.elapsed = Math.min(timeline.duration, st.elapsed + stepMs / 1000);
    return true;
  }
  if (st.stopAtRest) return false;            // still: the finished picture, painted once
  if (st.rest <= 0) st.rest = hold(st);       // finished: rest before playing again
  st.rest -= 1;
  if (st.rest <= 0) {
    st.instance = (st.instance + 1) % instances.length;
    st.elapsed = 0;
  }
  return true;
}

// The input that a link asks for: viz-i=2 in the query or the hash is the
// second input, counted from one as the figure's own counter shows it. Any
// other value, or none, is the lesson's own input.
export function requestedInput(link, count) {
  const match = /viz-i=(\d+)/.exec(link || '');
  const n = match ? Number(match[1]) : 1;
  return n >= 1 && n <= count ? n - 1 : 0;
}

// The second that a link asks the figure to pause at (viz-t=12), or null.
export function requestedSeconds(link) {
  const match = /viz-t=(\d+(?:\.\d+)?)/.exec(link || '');
  return match ? Number(match[1]) : null;
}
