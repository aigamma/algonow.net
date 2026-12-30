import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchesJson from '../python/fixtures/batches.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './accumulationModel.js';

// The worked example's training loop, played at a reading pace on its own ten
// examples. The model (accumulationModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons. After each rest the figure trains
// on further examples (alternate-inputs.json), each traced by the lesson's
// Python in alternate-traces.json: five micro-batches with three to an update,
// so two are left over for the last update and what shipped never uses them,
// then four micro-batches with four to an update, so nothing is left over and
// only the step that shipped is wrong.
export default function AccumulationViz() {
  const instances = useMemo(() => [JSON.parse(batchesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Five micro-batches of two examples each add their gradient sums to a running total; on the fourth the total is divided by the eight examples seen and one weight moves from 0 to 1.9125, and the fifth, left over, moves it to 2.3203. Over three epochs the accumulated loop settles near 3 while the loop that shipped, which never divides, swings to 7.65, minus 3.63, and 13.01. Each gradient sum flies from its card down into the box as it is added, and the red marker of the loop that shipped is seen jumping from weight to weight. After each rest it trains on further examples: five micro-batches with three to an update, where the last update takes the two left over and what shipped never uses them, then four micro-batches with four to an update, where nothing is left over and what shipped still swings further out each time"
    />
  );
}
