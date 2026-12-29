import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import runsJson from '../python/fixtures/runs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './releaseGateModel.js';

// The worked example's 24 cases as columns and its four runs as rows, with
// the cases that each run fails, the average, the verdict of the average,
// and the verdict of the gate with its reasons, played at a reading pace.
// The model (releaseGateModel.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function ReleaseGateViz() {
  const data = useMemo(() => JSON.parse(runsJson), []);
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
      ariaLabel="A grid of 24 columns, one for each case, and four rows: the baseline and the candidates A, B, and C. The first six columns are the cases that must pass. A red cell is a case that the run fails. The baseline fails four of the others. A fails two of the must-pass cases and one other, B fails three others, and C fails five others. Beside each row stand its average, the verdict as shipped, and the verdict of the gate: A is released as shipped with 87.5 percent and blocked by the gate, B is released by both, and C is blocked as shipped with 79.2 percent and released by the gate. In motion, each row, average, verdict, and line of reasons drops into its place as it fades in, the frame closes in on the must-pass columns, every line at the bottom rises in, and rings close on the cases each run fails, on each verdict with its average or its reasons, and on what the practice run left out, and then fade"
    />
  );
}
