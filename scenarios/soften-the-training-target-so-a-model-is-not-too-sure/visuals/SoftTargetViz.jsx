import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import targetsJson from '../python/fixtures/targets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './softTargetModel.js';

// The loss of one billing ticket, drawn against how far the score of its
// label stands above the scores of the other three classes, with how sure
// the model is under the axis. In red, as shipped, the target is all on the
// label and the loss falls all the way: a mark slides down it as training
// goes on, 54.81% sure after 3 steps and 99.95% after 3,000. In green, the
// target is softened to 0.925 on the label and 0.025 on each other class:
// the loss has a lowest point at 92.5%, and the mark comes to rest there.
// A table under the axes keeps how sure the model is after each number of
// steps. Amber shows the practice variation. Played at a reading pace. The
// model (softTargetModel.js) is a JavaScript port of solution.py and really
// trains the scores in the browser; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function SoftTargetViz() {
  const data = useMemo(() => JSON.parse(targetsJson), []);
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
      ariaLabel="The loss of one support ticket of the class billing, among four classes, drawn against how far the score of its label stands above the scores of the other classes. As shipped the target is all on the label, and the loss falls all the way as the model grows surer: 0.3567 when it is 70.0% sure, 0.0780 at 92.5%, and 0.0010 at 99.9%. So training has no place to stop: after 3 steps the model is 54.81% sure, after 30 steps 94.53%, after 300 steps 99.49%, and after 3,000 steps 99.95%. With the rule a soft share of 0.1 of the target is spread over all the classes, which makes 0.925 for the label and 0.025 for each other class. Against that target the loss is lowest when the model is 92.5% sure, 0.3488, and it rises to 0.6014 at 99.9%. Training comes to rest there: the model is 51.64% sure after 3 steps, 89.78% after 30, and 92.50% after 300 and after 3,000. In the practice variation the classes are not equally common: the class other is 3.0% of 1,000 tickets, the soft share spread evenly makes the targets say 5.2% for it on average, and spread by the share of each class 3.0%."
    />
  );
}
