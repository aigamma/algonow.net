import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import modelJson from '../python/fixtures/model.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './evalModeModel.js';

// Ten examples scored four times by one checkpoint: three validations in
// training mode, where dropout switches off some of the six inputs of the
// last layer, and one in evaluation mode, where every input is used, played
// at a reading pace. The model (evalModeModel.js) runs the same arithmetic as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function EvalModeViz() {
  const data = useMemo(() => JSON.parse(modelJson), []);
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
      ariaLabel="A table of ten examples with four columns. In each of the first three columns, a validation run in training mode, every example has six squares for the six inputs of the last layer: filled when the input stays and empty when dropout has switched it off, and a score beside them, in red when the answer is wrong. Different squares are empty in each run, and the runs get 7, 8, and 6 of 10 right. In the fourth column, evaluation mode, every square is filled, the scores are the plain ones, and 9 of 10 are right. The sixth example scores 0.00, +2.30, and -0.36 in the three runs, and +1.67 in evaluation mode. In motion, each row of a column drops into its place as it fades in, and so does each count; the band across the sixth example grows from its left, every line at the bottom rises in, and rings close on the wrong answers, on the sixth example run by run, and on the counts and what the lines say of them, and then fade"
    />
  );
}
