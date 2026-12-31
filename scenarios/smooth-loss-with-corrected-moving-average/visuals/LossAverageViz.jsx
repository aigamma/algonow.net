import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import lossesJson from '../python/fixtures/losses.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './lossAverageModel.js';

// The worked example's twelve losses with the moving average as shipped and
// the corrected one, played at a reading pace. The model (lossAverageModel.js)
// runs the same functions as solution.py and lays the steps on a timeline.
// After each rest it plays two further runs (alternate-inputs.json), each
// traced by the Python suite. The shared driver handles the canvas, the
// caption, the step buttons, and the change of input.
export default function LossAverageViz() {
  const instances = useMemo(() => [JSON.parse(lossesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A chart of the loss of twelve training steps, which falls with some noise from 2.31 to 1.90, with two smoothed curves. The moving average as shipped starts at 0 and climbs at every step, from 0.23 after the first step to 1.49 after the twelfth, far below the loss. Under the chart, bars show the share of the average that real losses have filled: 10 percent after one step, 47 percent after six, 72 percent after twelve. The corrected average, which is the average as shipped divided by that share, starts at 2.31, the first loss, and falls to 2.08, close to the losses throughout. With a beta of 0.9 the curve that starts at 0 is more than 5 percent too low until step 29, and with a beta of 0.99 until step 299. In motion, each point of the curve as shipped travels out of the one before, each corrected point rises straight up out of the point it divides, and a dashed line across the bars marks the 95 percent share the curve from 0 would need to be within 5 percent. After each rest the figure replays two further runs. A fine-tune whose loss falls from 1.62 to 1.21: as shipped the curve climbs from 0.16 to 0.98, and corrected it goes from 1.62 to 1.37 and rises at none of the steps; with a beta of 0.95 the curve from 0 stays more than 5 percent too low until step 59; in its practice a loss of 3.40 at step 3 is a spike against an average of 1.58 before it, and against the curve from 0 steps 2 to 5 would all be spikes. A pretraining run whose loss falls from 2.21 to 1.97: as shipped the curve climbs from 0.22 to 1.51, and corrected it goes from 2.21 to 2.10 and rises at one step; with a beta of 0.999 the curve from 0 stays more than 5 percent too low until step 2995; in its practice a loss of 7.85 at step 6 is a spike against an average of 2.19 before it, and against the curve from 0 steps 2 to 6 would all be spikes"
    />
  );
}
