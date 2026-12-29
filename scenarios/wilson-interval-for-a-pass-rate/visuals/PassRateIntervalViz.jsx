import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import evalsJson from '../python/fixtures/evals.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './passRateIntervalModel.js';

// The worked example's intervals, played at a reading pace on its own eval of
// twenty cases. The model (passRateIntervalModel.js) runs the same functions
// as solution.py and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function PassRateIntervalViz() {
  const data = useMemo(() => JSON.parse(evalsJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A scale of true pass rates from 60 to 105 percent, with three rows for 17, 19, and 20 passes out of 20 cases. In each row the interval the dashboard showed runs past 100 percent, or has no width at all for 20 of 20, and the Wilson interval stays on the scale: 64.0 to 94.8 percent, 76.4 to 99.1 percent, and 83.9 to 100 percent. Below, a histogram of ten thousand simulated evals with a true rate of 95 percent, of which 3,585 pass every case, and two bars: the dashboard's interval holds the true rate in 6,396 of them and the Wilson interval in 9,226. In motion, each interval the dashboard showed grows out of its rate both ways, each Wilson interval comes out of it and moves down into its own row, ten times the cases narrow two of them into white bars, and in the practice the interval of a perfect score narrows as the cases grow from 20 to 73, until its lower end passes 95 percent"
    />
  );
}
