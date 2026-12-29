import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchesJson from '../python/fixtures/batches.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './accumulationModel.js';

// The worked example's training loop, played at a reading pace on its own ten
// examples. The model (accumulationModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function AccumulationViz() {
  const data = useMemo(() => JSON.parse(batchesJson), []);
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
      ariaLabel="Five micro-batches of two examples each add their gradient sums to a running total; on the fourth the total is divided by the eight examples seen and one weight moves from 0 to 1.9125, and the fifth, left over, moves it to 2.3203. Over three epochs the accumulated loop settles near 3 while the loop that shipped, which never divides, swings to 7.65, minus 3.63, and 13.01. Each gradient sum flies from its card down into the box as it is added, and the red marker of the loop that shipped is seen jumping from weight to weight"
    />
  );
}
