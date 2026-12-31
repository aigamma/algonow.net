import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import agentJson from '../python/fixtures/agent.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './agentLoopModel.js';

// The worked example's two loops, played at a reading pace on its own three
// questions, and after each rest on two further sets of questions
// (alternate-inputs.json), each traced by the Python suite. The model
// (agentLoopModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function AgentLoopViz() {
  const instances = useMemo(() => [JSON.parse(agentJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Three questions, each with two rows of boxes, one box for each model call. The first question is answered at the third call in both rows. For the second, the loop that shipped asks for the same missing order 39 times and is cut off at call 40, and the guarded loop stops at call 3 on a repeated call. For the third, the loop that shipped tries twelve missing orders and then repeats until call 40, and the guarded loop stops at call 8, out of steps. Together the three questions cost 83 model calls as shipped and 14 with the guards. Each box drops into its row as its model call is made, a red bar grows across a row where it is cut, and when the guard refuses the repeat a red ring goes from the refused box back to the box of the same call. After each rest it replays two further sets of questions: a gateway that cuts a request off at call 25 and a cap of 7, where the third question lists seven missing orders, and the three cost 53 model calls as shipped and 13 with the guards; then a gateway at call 35 and a cap of 10, where the third question lists twenty missing orders, and the three cost 73 model calls as shipped and 16 with the guards. In each, the second question is stopped at call 3 on a repeated call, and the third at its cap"
    />
  );
}
