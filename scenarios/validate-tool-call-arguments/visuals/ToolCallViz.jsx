import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import callsJson from '../python/fixtures/calls.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './toolCallModel.js';

// The worked example's check, played at a reading pace on its own five tool
// calls. The model (toolCallModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function ToolCallViz() {
  const data = useMemo(() => JSON.parse(callsJson), []);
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
      ariaLabel="Five tool calls, each drawn as a row of its arguments. Run as they came, one call is right, two crash, and two run that never should have: a refund of minus 20 and a refund of 1.00 for an amount of True. Checked against a schema first, one call runs and four are rejected, each broken argument outlined in red with a few words that say what is wrong. The model writes each call out argument by argument; as shipped, a token carries every call straight to the tool; then a line sweeps along the arguments of each call, outlining each in green or red as it passes, the boxes of the fourth call move apart to make room for the missing ticket id, and only the first call travels on to run"
    />
  );
}
