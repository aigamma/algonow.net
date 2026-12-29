import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './mistakeCostModel.js';

// Two models on the same twenty tickets, each as a table of true and chosen
// queues: the right answers on the diagonal, the mistakes off it, the cost of
// each kind of mistake, and what the mistakes of each model cost, played at a
// reading pace. The model (mistakeCostModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function MistakeCostViz() {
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
      ariaLabel="Two tables of three rows and three columns, one for each model. A row is the true queue of a ticket, outage, billing, or question, and a column is the queue that the model chose. Model A has 4, 6, and 8 tickets on the diagonal and 2 outages in the question column, each at 60 minutes: 18 of 20 right, and mistakes that cost 120 minutes. Model B has 6, 5, and 6 on the diagonal, 1 billing ticket in the question column at 10 minutes, and 2 questions in the outage column at 15 minutes each: 17 of 20 right, and mistakes that cost 40 minutes. Model A is marked as picked by right answers, and model B as picked by cost. In motion, a white ring closes on each cell that a line counts as the line comes: the diagonal for the right answers, and the mistakes for each sum of costs"
    />
  );
}
