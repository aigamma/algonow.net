import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import lossesJson from '../python/fixtures/losses.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './lossAverageModel.js';

// The worked example's twelve losses with the moving average as shipped and
// the corrected one, played at a reading pace. The model (lossAverageModel.js)
// runs the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function LossAverageViz() {
  const data = useMemo(() => JSON.parse(lossesJson), []);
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
      ariaLabel="A chart of the loss of twelve training steps, which falls with some noise from 2.31 to 1.90, with two smoothed curves. The moving average as shipped starts at 0 and climbs at every step, from 0.23 after the first step to 1.49 after the twelfth, far below the loss. Under the chart, bars show the share of the average that real losses have filled: 10 percent after one step, 47 percent after six, 72 percent after twelve. The corrected average, which is the average as shipped divided by that share, starts at 2.31, the first loss, and falls to 2.08, close to the losses throughout. With a beta of 0.9 the curve that starts at 0 is more than 5 percent too low until step 29, and with a beta of 0.99 until step 299. In motion, each point of the curve as shipped travels out of the one before, each corrected point rises straight up out of the point it divides, and a dashed line across the bars marks the 95 percent share the curve from 0 would need to be within 5 percent"
    />
  );
}
