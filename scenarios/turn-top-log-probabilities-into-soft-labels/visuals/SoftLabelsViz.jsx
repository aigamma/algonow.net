import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import answersJson from '../python/fixtures/answers.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './softLabelsModel.js';

// The five most likely tokens of one of the teacher's answers, each with its
// log probability and a bar for its probability, and beside them the three
// labels of that answer: as shipped, where only a token that is exactly a
// label counts, and with the rule, where every form of a label is added up
// and the sums are scaled to one; then a table of all six answers, played at
// a reading pace. The model (softLabelsModel.js) is a JavaScript port of
// solution.py and really makes the labels in the browser; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function SoftLabelsViz() {
  const data = useMemo(() => JSON.parse(answersJson), []);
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
      ariaLabel="The five most likely tokens of the teacher's answer to ticket t2, each with its log probability and its probability: access with a space in front 0.40, billing with a space in front 0.25, Billing with a capital 0.20, billing 0.08, and bug with a space in front 0.05. As shipped only the token that is exactly billing counts, and scaled to one the teacher looks certain of billing. With the rule the three forms of billing are added up to 0.53, and the labels scaled to one are billing 0.54, access 0.41, and bug 0.05. A table of all six answers follows: as shipped four of five labels are certain and one answer has no label; with the rule none is certain and one answer, which begins with I and Sorry, is set aside"
    />
  );
}
