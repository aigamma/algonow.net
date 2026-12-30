import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import verdictsJson from '../python/fixtures/verdicts.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './judgeOrderModel.js';

// The worked example's two passes, played at a reading pace on its own twelve
// questions, and after each rest on two further sets of verdicts
// (alternate-inputs.json), each traced by the Python suite. The model
// (judgeOrderModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function JudgeOrderViz() {
  const instances = useMemo(() => [JSON.parse(verdictsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twelve questions, each judged twice. With prompt A's answer shown first the judge picks A nine times and B three times. With B's answer shown first it picks A four times and B eight times. Counting a win only when the judge picks the same prompt in both orders gives A four, B three, and five ties; the judge chose the answer it read first in 17 of 24 judgments. Each pick fills its box out of the middle; a token from every pick goes to the count of its pass, which is written once they have arrived; and the two picks of each question meet at its result. After each rest it replays two further sets of verdicts: ten questions about a product, where A leads 7 to 3 as shipped and B leads 8 to 2 the other way round, so that in both orders B wins 2 and A 1, with 7 ties, and the half points give B 5.5 to 4.5; then nine coding questions, where A leads 7 to 2 as shipped and B 5 to 4 the other way round, while in both orders A wins 3 and B 1, with 5 ties, and the half points give A 5.5 to 3.5"
    />
  );
}
