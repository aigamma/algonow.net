import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './groupSplitModel.js';

// The worked example's two splits, played at a reading pace on its own sixteen
// tickets. The model (groupSplitModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function GroupSplitViz() {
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
      ariaLabel="Sixteen support tickets from six customers, each drawn as a box marked with its customer, split into train and validation two ways. A shuffle of the tickets holds out four, and all four are from customers that also have tickets in train. A shuffle of the customers holds out two whole customers, four tickets, and no customer is on both sides. Each ticket flies from the file to its place in each split, and the tickets of a customer fly together into its group"
    />
  );
}
