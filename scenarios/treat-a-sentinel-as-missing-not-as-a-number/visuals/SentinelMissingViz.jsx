import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ratingsJson from '../python/fixtures/ratings.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './sentinelMissingModel.js';

// Six answers, each with the five values that the export holds for five users
// and a line of stars from -1 to 5. A red ring marks the mean as shipped, in
// which every -1 counts as a rating; then the -1 are struck out, and a green
// dot moves from the ring to the mean of the ratings that are present, played
// at a reading pace. The model (sentinelMissingModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function SentinelMissingViz() {
  const data = useMemo(() => JSON.parse(ratingsJson), []);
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
      ariaLabel="Six answers as rows: refund steps, reset a password, change the plan, export the data, delete an account, and invoice by mail. Each row has five boxes with the exported values, of which 12 of 30 are a -1, struck out, and a line of stars from -1 to 5 with a vertical line at 4.0, from which an answer is kept. On each line a red ring marks the mean as shipped: 2.40, 4.60, 1.20, 1.40, -1.00, and 2.80. A green dot marks the mean of the ratings that are present: 4.67 from 3, 4.60 from 5, 4.50 from 2, 2.00 from 4, none for delete an account, and 3.75 from 4. As shipped one answer is kept, reset a password; by the rule three are kept, and one answer has no rating at all. In motion, the answers rise in one after another, the red rings close in on the means as shipped, the line at 4.0 grows down, each strike is drawn across its box in turn, and the dots slide; rings close on both means of refund steps, on the answer kept as shipped, on the answer with no rating, and on the two answers that shipped drops and the rule keeps; and each text rises in as it comes."
    />
  );
}
