import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import promptsJson from '../python/fixtures/prompts.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelingResumeModel.js';

// The worked example's eight prompts and two runs of the labeling job, the
// first of them killed during a call, as shipped and with the rule, played at
// a reading pace. The model (labelingResumeModel.js) runs the same functions
// as solution.py on a string in place of the output file and lays the steps
// on a timeline; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function LabelingResumeViz() {
  const data = useMemo(() => JSON.parse(promptsJson), []);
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
      ariaLabel="Eight prompts, p01 to p08, and two ways of labeling them, each shown as two runs with the output file after each run. As shipped, the first run asks the teacher six times, is killed during the sixth call, and leaves nothing in the file; the second run asks all eight times: fourteen calls for eight labels. With the rule, the first run is killed during the same call and leaves five labels in the file and a line that was cut off; the second run finds the five labels and asks only for p06, p07, and p08: nine calls for eight labels. With the rule each label falls into the file out of its call as soon as the call returns; as shipped the whole file falls in at once, only when the second run is done"
    />
  );
}
