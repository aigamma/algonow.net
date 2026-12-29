import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import canaryJson from '../python/fixtures/canary.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './canarySetModel.js';

// Ten canary tickets as columns: a row with the labels that the teacher gave
// at the start, and under it a row for each of four parts of a labeling run,
// with the labels of that day, red where a label is another one than at the
// start, played at a reading pace. The model (canarySetModel.js) runs the
// same functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function CanarySetViz() {
  const data = useMemo(() => JSON.parse(canaryJson), []);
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
      ariaLabel="Ten canary tickets as columns. The first row holds the labels at the start: refund, billing, login, refund, order, login, refund, billing, order, refund. Under it are four rows, one for each part of the run, with the labels of that day. On monday all ten labels are the same as at the start. On tuesday one label differs, in red: ticket 6 is billing where it was login. On wednesday four labels differ: tickets 1, 4, 7, and 10 are billing where they were refund. On thursday four labels differ. Three columns at the right give the count of same labels, 10, 9, 6, and 6 of 10, the decision as shipped, which is go on all four days, and the decision by the rule: go, go, stop, stop. A green line above the row of wednesday marks where the run stops by the rule. In motion each box drops into its place, a red ring closes on each label that is another one than at the start, and the line of the stop grows across."
    />
  );
}
