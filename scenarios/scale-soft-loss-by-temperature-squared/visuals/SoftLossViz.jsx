import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketJson from '../python/fixtures/ticket.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './softLossModel.js';

// The worked example's measurement, played at a reading pace on its own
// ticket, and after each rest on two further tickets (alternate-inputs.json),
// each traced by the Python suite. The model (softLossModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, the step buttons, and the change of input.
export default function SoftLossViz() {
  const instances = useMemo(() => [JSON.parse(ticketJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="The probabilities a teacher and a student give four classes for one ticket, softened by a temperature, and bars that show who pulls on the student. As shipped, the teacher's share of the pull falls from 41.9 percent at temperature 1 to 17.0 percent at 2 and 4.8 percent at 4. With the soft loss multiplied by the temperature squared, the share is 41.9, 44.9, and 44.7 percent. The probability bars grow out one class at a time, and each share bar sweeps out from the left with the teacher's part in proportion. After each rest it replays two further tickets: three classes at temperatures 1, 3 and 6, where as shipped the teacher's share falls from 35.7 to 1.5 percent and with the factor stays between 35.4 and 35.8 percent; then five classes at temperatures 1, 2 and 5, where it falls from 29.8 to 2.0 percent as shipped and rises from 29.8 to 33.3 percent with the factor"
    />
  );
}
