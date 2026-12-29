import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import resultsJson from '../python/fixtures/results.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './sliceAccuracyModel.js';

// The worked example's three comparisons, played at a reading pace on its own
// four rows of counts. The model (sliceAccuracyModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function SliceAccuracyViz() {
  const data = useMemo(() => JSON.parse(resultsJson), []);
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
      ariaLabel="Three bar charts comparing two prompts. Over everything at once prompt B has 67.5 percent and prompt A 52.5. Slice by slice prompt A is ahead, 90 to 80 percent on billing tickets and 40 to 30 on outage tickets. Two strips show why: prompt A was run on 25 percent billing tickets and prompt B on 75 percent. On one mix of 60 percent billing and 40 percent outage, prompt A has 70 percent and prompt B 60. The bars grow up from their axes, the strips sweep out, and for the common mix each slice bar, cut to its share of the mix, flies over and stacks into the bar; a green measure shows the same ten point gap in each slice and on the mix"
    />
  );
}
