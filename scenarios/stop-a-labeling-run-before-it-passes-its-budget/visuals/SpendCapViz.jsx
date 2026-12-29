import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './spendCapModel.js';

// Money from left to right, with a bar at the budget. Three rows: the
// estimate that the script that shipped made from the input alone, the
// run as it shipped with a segment for every call, and the run with the
// rule, where a thin bar over the row shows what the next call could
// cost before the call is made. Played at a reading pace. The model (spendCapModel.js)
// is a JavaScript port of solution.py and really adds up the money in
// the browser; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function SpendCapViz() {
  const data = useMemo(() => JSON.parse(ticketsJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace), [trace]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A picture of the money of a labeling run, from left to right, with a bar at the budget of two cents. The first row is the estimate that the script that shipped made before the run, from the input alone: a bar that ends before the budget, at 0.014460 dollars. The second row is the run as it shipped: eight segments, one for the call of each ticket, that go on far past the budget, to 0.048360 dollars; the segments from the fourth call on are red. The third row is the run with the rule. Before each call a thin bar over the row shows the most that the call could cost, and words under the row give the amount; for the first three tickets that bar ends at or before the budget, the call is made, and a green segment shows what it really cost. For the fourth ticket the thin bar is red and reaches past the budget, and the run stops there, with 0.019350 dollars spent. Three lines of text say what the rule does before and after a call, and a last line gives the practice variation with four calls at once. In motion, the bar of the budget grows down, the estimate and every segment grow from the left, each thin bar grows as its call begins, rings close on the budget, the estimate, the call that passes the budget, the money past it, the first thin bar, the call that is not made, and what the rule paid, and every text rises in."
    />
  );
}
