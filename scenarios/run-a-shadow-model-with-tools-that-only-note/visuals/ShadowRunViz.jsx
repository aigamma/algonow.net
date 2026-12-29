import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './shadowRunModel.js';

// A table with a row for each of eight tickets that ask for money back:
// the order with its days and its sum, the call of the live model, the
// call of a candidate that answers the same ticket in its shadow, what
// was paid, and the notes of the shadow. As shipped the shadow ran the
// same tools, so five sums stand in the paid column in red beside the
// four of the live model. With the rule they leave that column and stand
// in the notes, in green. Marks show the three tickets that the two
// models answer differently, and amber words the two on which the
// candidate of the practice variation fails. Played at a reading pace.
// The model (shadowRunModel.js) is a JavaScript port of solution.py and
// really computes in the browser; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function ShadowRunViz() {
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
      ariaLabel="A table with a row for each of eight tickets that ask for money back, with the order, the days since it was delivered, and the sum. The live model refunds four of them: A1, A3, A6, and A8, 168.00 in all. A candidate answers the same tickets in its shadow and asks for five refunds: A1, A2, A3, A7, and A8. As shipped the shadow ran the same tools, so its five refunds were paid as well, 133.00: three orders twice, and two that the live model had refused. With the rule a shadow run comes with a list for notes: its five calls are written down and not run, and four refunds are paid, all by the live model. Its look-ups are still run, sixteen in all. The notes say that the candidate would also refund A2 and A7, 94.00 more, and would not refund A6. In the practice variation the candidate fails on two tickets, A2 and A7: as the file ships the error ends the run after two tickets, and with a try of its own all eight are answered and both failures are written down. In motion each red sum turns green where it stood and glides into the notes, and each mark grows from its middle."
    />
  );
}
