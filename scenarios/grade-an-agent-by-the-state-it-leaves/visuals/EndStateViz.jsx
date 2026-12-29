import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import runsJson from '../python/fixtures/runs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './endStateModel.js';

// A row for the reference and one for each of the five runs: a box for
// each call (darker for a call that only reads), the verdict by the steps,
// the state that the calls leave (a cell for each order and one for the
// emails, red where it is not what the reference leaves), and the verdict
// by the state. A mark stands before the two runs that fail by their steps
// and leave the state of the reference. Played at a reading pace. The model
// (endStateModel.js) is a JavaScript port of solution.py and really
// replays every run in the browser; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function EndStateViz() {
  const data = useMemo(() => JSON.parse(runsJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A picture with six rows. The first row is the reference: three boxes for its calls, refund o17, email o17, and cancel o18, and on the right the state that they leave: o17 refunded, o18 cancelled, o19 shipped, and one email. Under it is a row for each of five runs. Run 1 has the same three boxes. Run 2 has five boxes, two of them darker, for calls that only look an order up. Run 3 has the three calls in another order. Run 4 cancels o19 in place of o18. Run 5 has two boxes and sends no email. A first column of verdicts, by the steps, says pass for run 1 and fail for the four others. Then the state of every run is shown. Runs 1, 2, and 3 leave the state of the reference. Run 4 leaves o18 paid, in red, and run 5 has no email, in red. A second column of verdicts, by the state, says pass for runs 1, 2, and 3, and fail for runs 4 and 5. A mark stands before run 2 and run 3: they fail only by their steps. Three lines at the bottom give the results, and a last line gives the practice variation. In motion each box, verdict, and cell drops into its place, the lines of text rise in, the marks grow, and rings close on the calls of the reference, on the reads of run 2 and the calls of run 3, on the verdicts in turn, on the state of the reference and of run 2, on what run 4 and run 5 leave wrong, on the marks with both of their verdicts, and on what the practice compares and how many runs it passes"
    />
  );
}
