import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import labelsJson from '../python/fixtures/labels.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './goldFirstModel.js';

// The worked example's two sets of labels merged as shipped and with the
// rule, played at a reading pace. The model (goldFirstModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function GoldFirstViz() {
  const data = useMemo(() => JSON.parse(labelsJson), []);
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
      ariaLabel="A table of eleven support tickets with the label a teacher model gave ten of them and the gold label people gave five of them, and two merged columns. As shipped, the gold labels are written first and the teacher's labels over them, so for t05 and t09, where the two differ, the teacher's label is what is left: refund where the gold label is chargeback, and billing where the gold label is refund. Three of five gold labels remain. With the rule, the teacher's labels are written first and the gold labels over them, so all five gold labels are in the table, each label with its source: five gold and six from the teacher. The two sources disagree on two of the four tickets that both labeled. Each label flies into the merged column along its row, and the pass that comes second lands on top"
    />
  );
}
