import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketJson from '../python/fixtures/ticket.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './softLossModel.js';

// The worked example's measurement, played at a reading pace on its own
// ticket. The model (softLossModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function SoftLossViz() {
  const data = useMemo(() => JSON.parse(ticketJson), []);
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
      ariaLabel="The probabilities a teacher and a student give four classes for one ticket, softened by a temperature, and bars that show who pulls on the student. As shipped, the teacher's share of the pull falls from 41.9 percent at temperature 1 to 17.0 percent at 2 and 4.8 percent at 4. With the soft loss multiplied by the temperature squared, the share is 41.9, 44.9, and 44.7 percent. The probability bars grow out one class at a time, and each share bar sweeps out from the left with the teacher's part in proportion"
    />
  );
}
