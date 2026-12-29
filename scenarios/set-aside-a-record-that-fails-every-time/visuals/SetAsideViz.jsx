import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './setAsideModel.js';

// Ten tickets in two rows, as shipped above and the rule below. A bar
// marks the saved place, and a mark under a ticket is a try that failed on
// it. As shipped the marks pile up under one ticket and the bar never
// moves. With the rule the ticket is set aside after three tries, and the
// stream goes on. A third row shows the practice variation. Played at a
// reading pace. The model (setAsideModel.js) is a JavaScript port of
// solution.py and really runs the supervisor in the browser; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function SetAsideViz() {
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
      ariaLabel="A picture of a stream of ten refund tickets, drawn twice: as shipped above, and with the rule below. A bar marks the place that the worker has saved, and a red mark under a ticket is a try that failed on it. As shipped, the first run dies at ticket t4 on a timeout, the second gets past it and dies at t6, whose amount is no number, and runs 3 to 10 all die at t6: nine marks pile up under it, the bar never moves, and 5 of 10 tickets are written. With the rule, t4 is written on its second try. Under t6 three marks appear, one for each try, and then the next run sets t6 aside with its count and goes on to t7 and t8. The same happens at t9, which kills the process: three marks, and then it is set aside and t10 is written. In the end 8 of 10 tickets are written and 2 are set aside, after 8 runs. A third row shows the practice variation: while the store of rows is down for 7 tries, counting those tries sets aside two good tickets, t1 and t2. In motion, each ticket rises into its place as it fades in, the bar of the saved place glides from where each run begins to where it ends as the tickets it goes past are written, the mark of each try that failed grows under its ticket, and a ring closes on t6, where the place as shipped stops, on the three marks of t6, on t6 and t9 as the rule sets them aside, and on t1 and t2, good tickets that the outage sets aside."
    />
  );
}
