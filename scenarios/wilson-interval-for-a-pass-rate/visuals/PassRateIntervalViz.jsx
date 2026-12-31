import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import evalsJson from '../python/fixtures/evals.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './passRateIntervalModel.js';

// The worked example's intervals, played at a reading pace on its own eval of
// twenty cases, and after each rest on two further evals
// (alternate-inputs.json), each traced by the Python suite. The model
// (passRateIntervalModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// the step buttons, and the change of input.
export default function PassRateIntervalViz() {
  const instances = useMemo(() => [JSON.parse(evalsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="A scale of true pass rates from 60 to 105 percent, with three rows for 17, 19, and 20 passes out of 20 cases. In each row the interval the dashboard showed runs past 100 percent, or has no width at all for 20 of 20, and the Wilson interval stays on the scale: 64.0 to 94.8 percent, 76.4 to 99.1 percent, and 83.9 to 100 percent. Below, a histogram of ten thousand simulated evals with a true rate of 95 percent, of which 3,585 pass every case, and two bars: the dashboard's interval holds the true rate in 6,396 of them and the Wilson interval in 9,226. In motion, each interval the dashboard showed grows out of its rate both ways, each Wilson interval comes out of it and moves down into its own row, ten times the cases narrow two of them into white bars, and in the practice the interval of a perfect score narrows as the cases grow from 20 to 73, until its lower end passes 95 percent. After each rest it replays two further evals: twenty-five cases, where the old prompt passed 22, the Wilson interval of a perfect score runs from 86.7 to 100 percent, and of ten thousand evals with a true rate of 96 percent, 3,558 pass every case, the second most likely result; then forty cases, where the old prompt passed 37, the Wilson interval of a perfect score runs from 91.2 to 100 percent, and of twenty thousand evals with a true rate of 98 percent, 8,787 pass every case, the most likely result. In each, the old prompt and the new one still share a range, and ten times the cases set them apart"
    />
  );
}
