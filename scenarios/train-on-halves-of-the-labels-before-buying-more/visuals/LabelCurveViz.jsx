import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import runsJson from '../python/fixtures/runs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelCurveModel.js';

// A learning curve drawn from the labels that are there: one column for each
// size, a dot for each student trained on one part, the mean of each size in
// green with the gain of each doubling, and in red the two single runs that
// were compared as shipped, played at a reading pace. The model
// (labelCurveModel.js) is a JavaScript port of solution.py and lays the steps
// on a timeline; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function LabelCurveViz() {
  const data = useMemo(() => JSON.parse(runsJson), []);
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
      ariaLabel="A learning curve with four columns, for students trained on 400, 800, 1600, and 3200 labels, each column the double of the one before. Every dot is one student, trained on one equal part of the 3200 labels: eight dots between 73.4 and 78.8 percent for 400 labels, four between 77.8 and 80.4 for 800, two at 82.9 and 80.9 for 1600, and one at 83.5 for all labels. A red line joins the first half, at 82.9, to the whole, at 83.5: as shipped, a gain of 0.6 points. A green bar marks the mean of each column, at 76.3, 79.4, 81.9, and 83.5 percent, and a green curve through the means rises by 3.1, 2.5, and 1.6 points from doubling to doubling. A table at the right lists the means and the gains, and the bar of 1.0 points that a doubling must gain. In motion, the parts of the labels and their students come in one after another, the brackets grow down, the red line and the green means and curve grow, rings close on how far apart the runs lie with the fewest labels and with the halves, on the gain as shipped, and on the gain of the last doubling, and every text rises in."
    />
  );
}
