import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import runJson from '../python/fixtures/run.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './resumeModel.js';

// The worked example's three runs, played at a reading pace with its own
// settings. The model (resumeModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function ResumeViz() {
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
      ariaLabel="Two charts over the twenty steps of a training run: the learning rate, and the weight. An uninterrupted run ends at a weight of 3.0199. After a crash at step ten, a run resumed from the weight alone starts its learning rate schedule again and ends at 2.1461. A run resumed from a checkpoint that holds the step and the velocity follows the uninterrupted run exactly and ends at 3.0199"
    />
  );
}
