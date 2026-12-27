import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import loadsJson from '../python/fixtures/loads.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './steadyScaleModel.js';

// Twenty-four minutes of load as bars, twice: above with the plan that
// shipped, which follows the minute before and changes fifteen times, and
// below with the plan of the rule, which rises at once and falls only after
// five quiet minutes. In each chart a thin line is the plan and a thick one
// the replicas that are ready; the part of a bar that no ready replica could
// take is red. Totals stand to the right, and under them the night of the
// practice variation. Played at a reading pace. The model
// (steadyScaleModel.js) is a JavaScript port of solution.py and really plays
// both plans in the browser; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function SteadyScaleViz() {
  const data = useMemo(() => JSON.parse(loadsJson), []);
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
      ariaLabel="A picture of 24 minutes of load, drawn twice as bars, with lines across for what one, two, three, and four replicas can answer. In the upper chart the plan that shipped follows the minute before: it changes fifteen times between two, three, and four replicas, and the replicas that are ready never rise above three, since every new replica is stopped while it still loads. The parts of the bars that no ready replica could take are red: 49 of 529 requests are turned away, with 9 starts and 69 replica minutes. In the lower chart the plan of the rule is the most replicas wanted in the last five minutes: it rises to four at minute two, a fourth replica is ready from minute four, and it stays through every dip until five quiet minutes have passed, at minute twenty-one. 4 requests are turned away, with 1 start and 88 replica minutes. A small chart of a night shows the practice variation: without a floor the replicas wanted fall to none, and with a floor of one they stay at one"
    />
  );
}
