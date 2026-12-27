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
      ariaLabel="Eight support tickets on a line of days from March 1 to May 2, each with a bar for its window of 14 days and a dot where it was escalated. A line marks the snapshot on March 31. As shipped every ticket has a label: four yes and four no. With the rule the five tickets whose window has closed are two yes and three no, and three tickets with an open window are not yet. A month later one label that shipped has changed, from no to yes for ticket t6, and no label of the rule has changed; the three that waited are two yes and one no"
    />
  );
}
