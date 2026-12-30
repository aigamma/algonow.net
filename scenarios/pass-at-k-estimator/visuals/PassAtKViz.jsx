import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import problemsJson from '../python/fixtures/problems.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './passAtKModel.js';

// The worked example's estimator, played at a reading pace on its own six
// problems. The model (passAtKModel.js) counts the same subsets as solution.py
// and lays the table on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the next run scores another
// six problems (python/fixtures/alternate-inputs.json), then the lesson's own.
// Each one's trace, which the Python tests derive from the same functions, is
// in alternate-traces.json; only the tests read it.
export default function PassAtKViz() {
  const instances = useMemo(() => [JSON.parse(problemsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="The pass at k estimator from the worked example: the subsets of three samples for one problem, then the table of estimates for six problems. Each subset is made of its samples, whose copies fly down into its row; each subset that holds a pass sends a token into the counter, nine of ten; the bars of each row grow to its estimates while the highlight slides down; and the six scores of each column travel down to the mean. After each rest it scores six SQL tasks from subsets of two of five samples, then six text tasks from subsets of two of four samples, where again every subset but one holds a pass"
    />
  );
}
