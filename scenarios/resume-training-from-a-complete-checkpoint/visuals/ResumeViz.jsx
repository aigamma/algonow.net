import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import runJson from '../python/fixtures/run.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './resumeModel.js';

// The worked example's three runs, played at a reading pace with its own
// settings, and after each rest with two further runs of other settings
// (alternate-inputs.json), each traced by the Python suite. The model
// (resumeModel.js) runs the same functions as solution.py and lays the steps
// on a timeline; the shared driver handles the canvas, the caption, the step
// buttons, and the change of input.
export default function ResumeViz() {
  const instances = useMemo(() => [JSON.parse(runJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Two charts over the twenty steps of a training run: the learning rate, and the weight. An uninterrupted run ends at a weight of 3.0199. After a crash at step ten, a run resumed from the weight alone starts its learning rate schedule again and ends at 2.1461. A run resumed from a checkpoint that holds the step and the velocity follows the uninterrupted run exactly and ends at 3.0199. After each rest it replays two further runs: twenty-eight steps toward a weight of 2.4, which end at 2.4145, where the run resumed from the weight alone after a crash at step fifteen ends at 3.3656; then sixteen steps toward 1.5, which end at 1.4987, where the run resumed from the weight alone after step nine ends at 0.7415. Each time the run resumed from a complete checkpoint ends on the same number as the uninterrupted one"
    />
  );
}
