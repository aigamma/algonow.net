import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import promptsJson from '../python/fixtures/prompts.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './pickWeightsModel.js';

// Twenty prompts, one line each, ten to a half of the picture: the id and
// the margin of the student. Then the chance of each to be sent to the
// teacher, by its margin, and the number it draws: a prompt is sent when
// its draw is below its chance, and eleven are. In red, as shipped, every
// label counts for 1, with a red box where the rule gives another weight.
// In green, the rule: a label counts for 1 over its chance, so the
// weights are 1.0, 2.0 and 4.0 and make 24.0 for the 20 prompts. Amber
// shows the practice variation, what labels of unequal weight are worth.
// Played at a reading pace. The model (pickWeightsModel.js) is a
// JavaScript port of solution.py and really picks and weighs the prompts
// in the browser, with the draws of the lesson's seed; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function PickWeightsViz() {
  const data = useMemo(() => JSON.parse(promptsJson), []);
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
      ariaLabel="Twenty prompts of an assistant, each with the margin of a small student model: the gap between its two best answers, from 0.03 to 0.96. A label of the large teacher model costs a call, so a prompt is sent to the teacher with a chance that depends on its margin: 1.00 below a margin of 0.2, 0.50 below 0.5, and 0.25 from there on. Each prompt draws a number from 0 to 1 and is sent when the number is below its chance. Eleven of twenty prompts are sent: all 4 with a chance of 1.00, 4 of the 6 with 0.50, and 3 of the 10 with 0.25. The student agrees with the teacher on 6 of the 11 labeled prompts. As shipped every label counts for 1, which gives 54.5 percent. With the rule a label counts for 1 over the chance it was picked with: 1.0, 2.0 or 4.0. The weights make 24.0 for the 20 prompts, and the student agrees on 17.0 of them by weight, 70.8 percent. On all twenty prompts, which only a table that is made up knows, the student agrees on 14, 70.0 percent. In the practice variation the eleven labels with weights of 1, 2 and 4 count as 8.5 labels of equal weight: the square of 24.0 over 68.0. In motion, each new cell rises into its line as it comes, one prompt after another."
    />
  );
}
