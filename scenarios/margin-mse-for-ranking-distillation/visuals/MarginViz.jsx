import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import pairsJson from '../python/fixtures/pairs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './marginModel.js';

// The worked example's two losses, played at a reading pace on its own four
// pairs. The model (marginModel.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function MarginViz() {
  const data = useMemo(() => JSON.parse(pairsJson), []);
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
      ariaLabel="Four pairs of scores shown for a teacher and two students, each pair as two points on a line with the gap between them drawn as a bar. Student a sits on a scale five higher and keeps every gap; student b sits on the teacher's scale and has almost no gaps. The loss on raw scores is 25 for student a and 0.0375 for student b; the loss on margins is 0 for student a and 0.15 for student b. The teacher's margin of every pair slides over each student's as an outline: it fits student a's bars and is far longer than student b's"
    />
  );
}
