import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './confusionModel.js';

// The worked example's counting, played at a reading pace on its own twenty
// tickets. The model (confusionModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function ConfusionViz() {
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
      ariaLabel="Twenty support tickets counted into a three by three confusion matrix by gold label and predicted label, then precision, recall, and F1 read for billing, outage, and account, with accuracy and macro F1 compared for the router and for a router that always answers billing. Each ticket flies from the strip into the cell of its pair as it is counted, and for the router that always answers billing the counts slide along their rows into the billing column"
    />
  );
}
