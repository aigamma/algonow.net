import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import agentJson from '../python/fixtures/agent.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './agentLoopModel.js';

// The worked example's two loops, played at a reading pace on its own three
// questions. The model (agentLoopModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function AgentLoopViz() {
  const data = useMemo(() => JSON.parse(agentJson), []);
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
      ariaLabel="Three questions, each with two rows of boxes, one box for each model call. The first question is answered at the third call in both rows. For the second, the loop that shipped asks for the same missing order 39 times and is cut off at call 40, and the guarded loop stops at call 3 on a repeated call. For the third, the loop that shipped tries twelve missing orders and then repeats until call 40, and the guarded loop stops at call 8, out of steps. Together the three questions cost 83 model calls as shipped and 14 with the guards. Each box drops into its row as its model call is made, a red bar grows across a row where it is cut, and when the guard refuses the repeat a red ring goes from the refused box back to the box of the same call"
    />
  );
}
