import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './classWeightsModel.js';

// The worked example's twenty tickets with the chance that each of two
// checkpoints gives them, and under them the loss of each checkpoint as a bar
// of two parts, first added up plainly and then with the weights, played at a
// reading pace. The model (classWeightsModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function ClassWeightsViz() {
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
      ariaLabel="Twenty tickets side by side, two of them marked as needing a person. For each ticket two dots give the chance that each checkpoint assigns: at step 300 every dot is at 0.2 or below, and at step 500 five dots are above the line at 0.5, both tickets that need a person and three others. Below, four bars show the loss of each checkpoint in two parts, from the eighteen tickets that need nobody and from the two that need a person. Added up plainly, step 300 has the shorter bar, 0.271 against 0.325. With the weights the part of the two tickets grows nine times against the other, and step 500 has the shorter bar, 0.427 against 0.930. In motion, each dot of step 500 glides from its chance at step 300, each bar grows from its start, and a ring closes on each flagged dot and on each loss that is kept."
    />
  );
}
