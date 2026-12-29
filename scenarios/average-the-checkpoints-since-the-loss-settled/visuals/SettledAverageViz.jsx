import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import runJson from '../python/fixtures/run.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './settledAverageModel.js';

// Twelve checkpoints of one run as points in the plane of their two
// weights, with rings of equal loss: the whole run on the left, and a
// close-up of the checkpoints since the loss settled on the right. The
// average of all is pulled away by the checkpoints of the fall; the average
// since the loss settled lies in the middle of the rest. Played at a
// reading pace. The model (settledAverageModel.js) is a JavaScript port of
// solution.py and really averages the checkpoints in the browser; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function SettledAverageViz() {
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
      ariaLabel="Two pictures of twelve checkpoints of one training run, each checkpoint a point whose place is its two weights, with rings of equal loss around the lowest point. The left picture shows the whole run: the first four checkpoints come in from far away while the loss falls from 6.585 to 0.445, and the other eight wander around the lowest point with losses between 0.327 and 0.349. The average of all twelve lies outside the eight, pulled toward the start, with a loss of 0.429, higher than the last checkpoint's 0.343. The right picture is a close-up: the average of the eight checkpoints since the loss settled lies in the middle of them, inside the smallest ring, with a loss of 0.323, lower than every single checkpoint. In motion, the rings grow out of the lowest point, each checkpoint glides from the one before it as its loss rises in, a circle closes on the last checkpoint, each average glides through the means of its first one, two, and more checkpoints to its place, and the mark of where the loss settled is drawn as one line as the checkpoints of the fall empty into rings."
    />
  );
}
