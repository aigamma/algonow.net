import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './reservoirModel.js';

// The worked example's reservoir, played at a reading pace on its own twenty
// tickets, and after each rest on two further streams (alternate-inputs.json),
// each traced by the Python suite. The model (reservoirModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, the step buttons, and the change of input.
export default function ReservoirViz() {
  const instances = useMemo(() => [JSON.parse(ticketsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="A stream of twenty tickets read once, and a reservoir of five slots. The first five tickets fill the slots; each later ticket draws a number, and takes a slot when the number is under five. The sample ends as tickets 4, 7, 8, 14, and 16. A bar chart shows that over ten thousand seeds every ticket is in the sample about one time in four, where reading the first five lines chose the same five every time, each ticket flying down into the slot it takes as the one it replaces falls out, and the bars growing from the baseline. After each rest it replays two further streams: fifteen tickets and three slots, where the first three draws throw out every ticket that the first lines chose and the sample ends as tickets 5, 12, and 14, each ticket chosen about one time in five; then sixteen tickets and two slots, where ticket 4 stays to the end and the last ticket takes a slot, each ticket chosen about one time in eight"
    />
  );
}
