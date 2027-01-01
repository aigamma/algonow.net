import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelWindowModel.js';

// Eight tickets on a line of days: a bar for the window of each, a dot for
// an escalation, and a line for the snapshot, with the labels that shipped
// and the labels of the rule beside them, on the day of the snapshot and a
// month later, played at a reading pace. The model (labelWindowModel.js) is
// a JavaScript port of solution.py and really labels the tickets in the
// browser; the shared driver handles the canvas, the caption, and the step
// buttons.
export default function LabelWindowViz() {
  const data = useMemo(() => JSON.parse(ticketsJson), []);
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
      ariaLabel="Eight support tickets on a line of days from March 1 to May 2, each with a bar for its window of 14 days and a dot where it was escalated. A line marks the snapshot on March 31. As shipped every ticket has a label: four yes and four no. With the rule the five tickets whose window has closed are two yes and three no, and three tickets with an open window are not yet. A month later one label that shipped has changed, from no to yes for ticket t6, and no label of the rule has changed; the three that waited are two yes and one no. In motion, the rows rise in one after another, the line of the snapshot grows down, each label rises in as it comes, and each window grows from the day its ticket was opened; rings close on the no of the youngest and of the oldest ticket with a no, where the line cuts each open window, on the no of t3 and on its dot after its window, and on each not yet. A month later the line glides on, a ring closes on the new dot of t6, the box closes in, and rings close on the labels of the three tickets that waited; the marks of the practice variation drop into their places."
    />
  );
}
