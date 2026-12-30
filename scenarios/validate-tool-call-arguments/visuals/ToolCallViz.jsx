import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import callsJson from '../python/fixtures/calls.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './toolCallModel.js';

// The worked example's check, played at a reading pace on its own five tool
// calls, then after each rest on two further sets of calls. The model
// (toolCallModel.js) runs the same functions as solution.py and lays the steps
// on a timeline; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function ToolCallViz() {
  const instances = useMemo(() => [JSON.parse(callsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Five tool calls, each drawn as a row of its arguments. Run as they came, one call is right, two crash, and two run that never should have: a refund of minus 20 and a refund of 1.00 for an amount of True. Checked against a schema first, one call runs and four are rejected, each broken argument outlined in red with a few words that say what is wrong. The model writes each call out argument by argument; as shipped, a token carries every call straight to the tool; then a line sweeps along the arguments of each call, outlining each in green or red as it passes, the boxes of the fourth call move apart to make room for the missing ticket id, and only the first call travels on to run. After each rest it replays further calls: four, where a refund of 30.00 for a reason the policy does not know runs that never should have, a call with a note and an amount of 650 and a call without an amount crash, and only the third call runs; then five, where refunds of 18.00 on a ticket given as a number, of 1200.00 and of 40.00 for a reason of None run that never should have, a call with a note, a numbered ticket, an amount of minus 5 and no reason crashes, and only the second call runs"
    />
  );
}
