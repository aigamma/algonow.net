import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import lossesJson from '../python/fixtures/losses.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './earlyStoppingModel.js';

// The worked example's walk over the validation losses, played at a reading
// pace on its own ten epochs. The model (earlyStoppingModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function EarlyStoppingViz() {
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
      ariaLabel="Validation loss plotted for ten epochs: it falls to 0.55 at epoch 5, with a bump at epoch 3, and then rises to 0.66 at epoch 10. The run that shipped kept the last epoch. Walking the epochs with a patience of 2 stops after epoch 7, when two epochs in a row have not set a new best, and keeps epoch 5. A pen draws the curve point by point; in the walk a cursor goes from epoch to epoch, the green ring goes from the old best to each new best, each epoch without a new best sends a token to the dot it fills, a new best empties the dots, and after epoch 7 the cursor goes on to the dashed line where training stops"
    />
  );
}
