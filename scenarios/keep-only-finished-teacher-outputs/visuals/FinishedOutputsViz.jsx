import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import outputsJson from '../python/fixtures/outputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './finishedOutputsModel.js';

// The worked example's seven teacher outputs, with the reason each ended, the
// end of its text, and the verdict of the two checks, played at a reading
// pace. The model (finishedOutputsModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function FinishedOutputsViz() {
  const data = useMemo(() => JSON.parse(outputsJson), []);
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
      ariaLabel="A table of seven teacher outputs, each with the reason it ended, a bar for the tokens it wrote against a limit of 32, the end of its text, and a verdict. As shipped all seven were training targets. In this lesson t1, t3, and t4 are kept: they ended with the reason stop, and their text is a complete JSON object. t2 and t5 are dropped because they were cut off at the limit, t6 because its text is not a complete object although its reason is stop, and t7 because a filter stopped it. The tickets of the kept outputs have 45 words on average, and those of the outputs that were cut off have 196. In motion, the rows drop in, a box walks down the reasons and drops each output that did not end with stop as it reaches it, a line grows under each finished text as it is read, rings tally the verdicts, and the labels of the two bars of words ride their ends"
    />
  );
}
