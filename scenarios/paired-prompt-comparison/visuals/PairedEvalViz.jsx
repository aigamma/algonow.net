import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './pairedEvalModel.js';

// The worked example's comparison, played at a reading pace on its own nine
// tickets. The model (pairedEvalModel.js) runs the same comparison as
// solution.py on the same lists and lays the decisions on a timeline; the
// shared LessonTimelineViz drives the canvas, the caption, and the buttons.
// After each rest the next run compares the prompts on another nine tickets
// (python/fixtures/alternate-inputs.json, each traced by the Python tests from
// the same solution), then on the lesson's own again.
export default function PairedEvalViz() {
  const instances = useMemo(() => [JSON.parse(ticketsJson), ...JSON.parse(alternatesJson).map((alternate) => alternate.input)].map((data) => {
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
      ariaLabel="The paired comparison from the worked example, sorting its nine tickets into the four combinations of prompt A right or wrong and prompt B right or wrong, and two further sets of nine tickets after each rest"
    />
  );
}
