import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelMergeModel.js';

// The worked example's merge, played at a reading pace on its own four
// tickets. The model (labelMergeModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function LabelMergeViz() {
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
      ariaLabel="Nine bars show the teacher's probabilities for one ticket, three intents for each of the student's classes: billing, access, and bug. The three billing intents hold 0.22, 0.20, and 0.18, and the largest single bar is the password intent of access, with 0.30. Added up, the student's probabilities are billing 0.60, access 0.33, and bug 0.07. As shipped, from the largest intent of each class, they were billing 0.39, access 0.54, and bug 0.07, which teaches the wrong class. A table of four tickets shows that what shipped teaches the wrong class for two of them. In motion, the nine bars grow one after another, amber outlines close in on the largest bar of each class, green rings close on each bar as its class is added up while the sums drop in, rings mark the two answers and the largest piece of each class, the tickets rise in with red rings on the two wrong classes, and rings mark the random count and the two steps of the practice"
    />
  );
}
