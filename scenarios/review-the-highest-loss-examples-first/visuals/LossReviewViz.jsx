import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import examplesJson from '../python/fixtures/examples.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './lossReviewModel.js';

// Twelve labeled examples twice: in the order of the file, with the four that
// the shipped review looked at, and sorted by loss, with the four that a
// review by loss looks at. A bar is the loss of an example, and a wrong label
// is marked when a review finds it, played at a reading pace. The model
// (lossReviewModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function LossReviewViz() {
  const data = useMemo(() => JSON.parse(examplesJson), []);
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
      ariaLabel="Two lists of the same twelve examples. Each row has the number of an example, its label, the probability that the model gives the label, and a bar for its loss. On the left the examples are in the order of the file, and a red line marks the first four, which were reviewed as shipped: one of them, example 2, has a wrong label. On the right the examples are sorted by loss, highest first, and a green line marks the first four: examples 7, 2, 10, and 5. The first three have a wrong label, with losses of 3.507, 2.996, and 2.526, and the label of example 5 is right. In motion, each row fades and rises in after the one before it, the bars of the losses grow, the lines beside the reviewed rows grow down, rings close on the loss of the first example, on the highest loss, and on each wrong label that a review finds, and every text rises in."
    />
  );
}
