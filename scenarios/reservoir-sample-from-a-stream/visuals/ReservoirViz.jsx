import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './reservoirModel.js';

// The worked example's reservoir, played at a reading pace on its own twenty
// tickets. The model (reservoirModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function ReservoirViz() {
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
      ariaLabel="A stream of twenty tickets read once, and a reservoir of five slots. The first five tickets fill the slots; each later ticket draws a number, and takes a slot when the number is under five. The sample ends as tickets 4, 7, 8, 14, and 16. A bar chart shows that over ten thousand seeds every ticket is in the sample about one time in four, where reading the first five lines chose the same five every time, each ticket flying down into the slot it takes as the one it replaces falls out, and the bars growing from the baseline"
    />
  );
}
