import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './lateRecordsModel.js';

// Twelve tickets as squares in two grids, a row for the day a ticket was
// written and a column for the night it arrived. As shipped, each night
// counts the day that has just ended, so the four tickets that arrive later
// are in no total. With the rule, each night counts again every day that
// its arrivals touch, and all twelve are counted. Played at a reading pace.
// The model (lateRecordsModel.js) is a JavaScript port of solution.py and
// really runs the jobs in the browser; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function LateRecordsViz() {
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
      ariaLabel="Two grids of twelve tickets drawn as squares, with a row for each of the four days on which tickets were written and a column for each of the five nights on which a job runs. Eight tickets stand on the night of their own day, and four stand one to three nights later. In the left grid, as shipped, each night counts only the day that has just ended, so every day has a total of two and the four late tickets are in no total. In the right grid, with the rule, each night counts again every day that its arrivals touch: night two counts days one and two, night four goes back to day one, and night five to day three, and the totals are four, three, three, and two, which is all twelve tickets. In motion, each square that a night counts fills from its middle as the night runs, and a ring closes on each late ticket: red as the job as shipped passes over it, green as the rule counts it."
    />
  );
}
