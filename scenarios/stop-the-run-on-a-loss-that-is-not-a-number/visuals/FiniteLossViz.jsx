import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import lossesJson from '../python/fixtures/losses.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './finiteLossModel.js';

// Twelve steps of a training run, each with its loss. The losses that are
// numbers get a mark on a number line, and the one that is not a number has
// no place on it. Below, a column for each step shows what the check that
// shipped says and what the rule says: as shipped the run goes on to the last
// step, and by the rule it stops at the first loss that is not a number,
// played at a reading pace. The model (finiteLossModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function FiniteLossViz() {
  const data = useMemo(() => JSON.parse(lossesJson), []);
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
      ariaLabel="A number line from 0 to 12 with the limit at 10, and marks for six losses between 1.09 and 2.31. Under it, twelve columns, one for each step of the run, with the loss of the step: six numbers that fall from 2.31 to 1.09, and then nan six times. In the row of the check that shipped every step has a square, which means the run goes on, and the last six are red, because they ran on a loss that is not a number. In the row of the rule the first six steps have a square, step 7 has a green square with the word stop, and the steps after it are not run. A frame marks the loss of step 6, 1.09, whose checkpoint is kept. In motion, each loss that is a number goes up from its step to its place on the line, and nan never does"
    />
  );
}
