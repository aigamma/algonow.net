import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import runJson from '../python/fixtures/run.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './stepCountModel.js';

// The worked example's count and its two schedules, played at a reading pace
// on its own run. The model (stepCountModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function StepCountViz() {
  const data = useMemo(() => JSON.parse(runJson), []);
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
      ariaLabel="Three lines count the steps of a run: 9,973 examples make 1,247 micro-batches in an epoch, those make 312 optimizer steps in an epoch, and three epochs make 936. Under them, a chart of the learning rate over optimizer steps. The schedule that shipped was built for 3,739 steps: it climbs for 374 steps and then falls slowly, and the run ends at step 936 with the rate at 93.3 percent of its peak. The schedule built from the count climbs for 94 steps and comes down to zero at step 936. In motion, the parts of the count drop in under rings on the short micro-batch, the short group and the totals, the axes grow, a pen leads each curve while a ring marks its peak, the end of the run is drawn down the chart while the shading grows across the steps that ran, the dots grow on the last step, the lines under the chart rise in under rings on their numbers, and two lines grow across the run at the mean rate of each schedule"
    />
  );
}
