import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelLeakModel.js';

// Eight tickets that are held back, and for each field what its own rule says
// about the label of each ticket: the value, the answer, and the count of
// right answers under the column, played at a reading pace. The model
// (labelLeakModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function LabelLeakViz() {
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
      ariaLabel="A table of the eight tickets that are held back, with the label of each: three were escalated and five were not. There is one column for each field: resolved_by, plan, channel, id, and incident_id. In a column, each row gives the value of the field for that ticket and the answer that the rule of the field gives, in red when it is wrong. The field resolved_by is right for 7 of 8 and stands on a band, above the limit of 0.8. The plan is right for 6 of 8. The channel, the id, and the incident id are right for 5 of 8, the same as the fallback, and the ids are marked as values that no rule has seen. In motion, each ticket, value, answer, and count drops into its place as it fades in, the band grows down from its top, every line at the bottom rises in, and rings close on the labels the fallback gets right, on the rule, on the wrong answer, on the field above the limit, and on the incident id that the check cannot see, and then fade"
    />
  );
}
