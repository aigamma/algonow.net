import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import scheduleJson from '../python/fixtures/schedule.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './lrScheduleModel.js';

// The worked example's schedule, drawn one bar per step at a reading pace. The
// model (lrScheduleModel.js) evaluates the same function as solution.py on the
// same parameters and lays the phases on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons. After each rest the next run
// plays another schedule with its own steps, warmup, hold and peak
// (python/fixtures/alternate-inputs.json), then the lesson's own. Each one's
// trace, which the Python tests derive from the same functions, is in
// alternate-traces.json; only the tests read it, so the page stays small.
export default function LrScheduleViz() {
  const instances = useMemo(() => [JSON.parse(scheduleJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="The learning-rate schedule from the worked example, one bar per step: linear warmup, cosine decay, and the practice hold, and two further schedules with their own steps, warmup and peak after each rest"
    />
  );
}
