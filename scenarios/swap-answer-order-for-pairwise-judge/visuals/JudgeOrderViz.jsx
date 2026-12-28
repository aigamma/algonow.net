import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import verdictsJson from '../python/fixtures/verdicts.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './judgeOrderModel.js';

// The worked example's two passes, played at a reading pace on its own twelve
// questions. The model (judgeOrderModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function JudgeOrderViz() {
  const data = useMemo(() => JSON.parse(verdictsJson), []);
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
      ariaLabel="Twelve questions, each judged twice. With prompt A's answer shown first the judge picks A nine times and B three times. With B's answer shown first it picks A four times and B eight times. Counting a win only when the judge picks the same prompt in both orders gives A four, B three, and five ties; the judge chose the answer it read first in 17 of 24 judgments. Each pick fills its box out of the middle; a token from every pick goes to the count of its pass, which is written once they have arrived; and the two picks of each question meet at its result"
    />
  );
}
