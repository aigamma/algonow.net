import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './confusionModel.js';

// The worked example's counting, played at a reading pace on its own twenty
// tickets. The model (confusionModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons. After each rest the figure counts
// further tickets (alternate-inputs.json), each traced by the lesson's Python
// in alternate-traces.json: a week where the router over-calls account, so
// account's precision makes it the weakest class, then another team's
// delivery, refund and damaged queues, where refund and damaged are confused
// with each other.
export default function ConfusionViz() {
  const instances = useMemo(() => [JSON.parse(ticketsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twenty support tickets counted into a three by three confusion matrix by gold label and predicted label, then precision, recall, and F1 read for billing, outage, and account, with accuracy and macro F1 compared for the router and for a router that always answers billing. Each ticket flies from the strip into the cell of its pair as it is counted, and for the router that always answers billing the counts slide along their rows into the billing column. After each rest it counts further tickets: a week where the router sends five tickets to account and only two belong there, then eighteen tickets for delivery, refund and damaged queues, where refund and damaged are confused with each other"
    />
  );
}
