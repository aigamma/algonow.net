import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import tiersJson from '../python/fixtures/tiers.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './asOfModel.js';

// A line for each customer over the days, dark while the customer is
// standard and light from the day it is priority, with a mark for each
// ticket on the day it was opened. Over a mark stands the tier that the
// ticket gets as shipped, which is the tier at the end of the line, and
// under it the tier from before its day, which is the line that leads up
// to the mark.
// Played at a reading pace. The model (asOfModel.js) is a JavaScript port
// of solution.py and really joins the tickets in the browser; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function AsOfViz() {
  const data = useMemo(() => JSON.parse(tiersJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A picture with five lines over the days from January to April, one for each customer. A line is dark while the customer is standard and light from the day it is priority: acme, cedar, and elm turn light, and birch and delta stay dark. A mark on a line is a ticket on the day it was opened, and a tall mark is a ticket that escalated. At the right end of each line stands the tier of today. Over each mark, in red, stands the tier that the ticket gets as shipped, which is the tier of today: all seven tickets of acme, cedar, and elm say priority. Under each mark, in green, stands the tier from before its day, which is the line that leads up to the mark: four of those seven say standard, and one ticket of delta, opened before the first record, says not known. One ticket of elm was opened on the very day that elm was raised, and it says standard. A red bar marks the five tickets that had another tier then. Three lines at the bottom give the results: as shipped 1 of 4 standard tickets and 4 of 7 priority tickets escalated, with the rule 4 of 7 standard tickets and 1 of 3 priority tickets, and a last line gives the practice variation"
    />
  );
}
