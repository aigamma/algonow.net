import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import promptsJson from '../python/fixtures/prompts.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelingResumeModel.js';

// The worked example's eight prompts and two runs of the labeling job, the
// first of them killed during a call, as shipped and with the rule, played at
// a reading pace. The model (labelingResumeModel.js) runs the same functions
// as solution.py on a string in place of the output file and lays the steps
// on a timeline. After each rest it plays two further labeling jobs
// (alternate-inputs.json), each traced by the Python suite. The shared driver
// handles the canvas, the caption, the step buttons, and the change of input.
export default function LabelingResumeViz() {
  const instances = useMemo(() => [JSON.parse(promptsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Eight prompts, p01 to p08, and two ways of labeling them, each shown as two runs with the output file after each run. As shipped, the first run asks the teacher six times, is killed during the sixth call, and leaves nothing in the file; the second run asks all eight times: fourteen calls for eight labels. With the rule, the first run is killed during the same call and leaves five labels in the file and a line that was cut off; the second run finds the five labels and asks only for p06, p07, and p08: nine calls for eight labels. With the rule each label falls into the file out of its call as soon as the call returns; as shipped the whole file falls in at once, only when the second run is done. After each rest the figure replays two further labeling jobs. First, six comments, c101 to c106, labeled for a moderation model, with the first run killed during the fourth call. As shipped the file is empty after the kill, and the next run asks all six again: ten calls for six labels, three of them paid for twice. With the rule the file keeps three labels and the line of c104, cut off in its label; the next run asks only for c104, c105, and c106: seven calls for six labels. In its practice the newer teacher t2 has c102 and c104, and t1 c101, c102, and c103. Then eight search queries, q1 to q8, labeled by intent, with the first run killed during the third call. As shipped the next run asks all eight again: eleven calls for eight labels, two of them paid for twice. With the rule the file keeps two labels and the start of the line of q3; the next run asks for q3 to q8: nine calls for eight labels. In its practice, whose last line is whole, t2 has q2, q4, and q5, and t1 q1 and q2"
    />
  );
}
