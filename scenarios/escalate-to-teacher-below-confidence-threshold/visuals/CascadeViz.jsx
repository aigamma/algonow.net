import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './cascadeModel.js';

// The worked example's sweep, played at a reading pace on its own ten audited
// requests. The model (cascadeModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function CascadeViz() {
  const data = useMemo(() => JSON.parse(requestsJson), []);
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
      ariaLabel="Ten audited requests placed by the student's confidence, each marked right or wrong for the student and for the teacher. A threshold line sweeps from left to right; requests at or below it are answered by the teacher. The accuracy of the cascade is plotted at every threshold: 0.60 with no escalation, 0.90 at a threshold of 0.70, 1.00 from 0.80 to 0.90, and 0.90 again when everything is escalated. The line glides from request to request, each request's outline moves to the teacher's square when the line reaches it, and each new dot of the curve travels from the one before it"
    />
  );
}
