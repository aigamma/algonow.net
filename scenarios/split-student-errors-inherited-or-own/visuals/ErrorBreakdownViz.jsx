import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import rowsJson from '../python/fixtures/rows.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './errorBreakdownModel.js';

// The worked example's breakdown, played at a reading pace on its own twenty
// tickets. The model (errorBreakdownModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function ErrorBreakdownViz() {
  const data = useMemo(() => JSON.parse(rowsJson), []);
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
      ariaLabel="Twenty test tickets in columns, each with its label, the teacher's answer, and the student's answer. The teacher is right on 75 percent and the student on 70 percent. Of the student's six errors, three repeat the teacher's wrong answer, one more is on a ticket the teacher also gets wrong, and two are the student's own. On thirteen tickets both are right, and on one the student is right where the teacher is wrong. Each ticket's colored mark flies down into the bar of its outcome, which grows by one as it lands"
    />
  );
}
