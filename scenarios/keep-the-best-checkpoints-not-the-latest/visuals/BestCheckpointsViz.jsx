import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import checkpointsJson from '../python/fixtures/checkpoints.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './bestCheckpointsModel.js';

// The worked example's ten checkpoints and what is left on disk after every
// save, as shipped and with the rule, played at a reading pace. The model
// (bestCheckpointsModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function BestCheckpointsViz() {
  const data = useMemo(() => JSON.parse(checkpointsJson), []);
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
      ariaLabel="A chart of the evaluation loss of a fine-tuning run at ten steps, from 1000 to 10000. The loss falls from 1.92 to 1.07 at step 4000 and then rises to 1.55. Under the chart, two rows show which checkpoints are on disk. As shipped, the three latest stay: at the end steps 8000, 9000, and 10000, and the checkpoint of step 4000, which had the lowest loss, is marked as deleted. With the rule, the three lowest losses and the latest checkpoint stay: steps 4000, 5000, 6000, and 10000. Each checkpoint drops from the chart into the rows when it is saved, and collapses when it is deleted"
    />
  );
}
