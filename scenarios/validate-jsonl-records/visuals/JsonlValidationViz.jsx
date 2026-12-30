import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import linesJson from '../python/fixtures/lines.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './jsonlValidationModel.js';

// The worked example's checks, played at a reading pace on its own nine lines.
// The model (jsonlValidationModel.js) runs the same checks as solution.py on
// the same lines and lays the decisions on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons. After each rest the
// next run plays another export with its own limit and faults
// (python/fixtures/alternate-inputs.json, each traced by the Python tests from
// the same functions), then the lesson's own.
export default function JsonlValidationViz() {
  const instances = useMemo(() => [JSON.parse(linesJson), ...JSON.parse(alternatesJson).map((alternate) => alternate.input)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz width={W} height={H} stepMs={STEP_MS} instances={instances} drawScene={drawScene}
      ariaLabel="The validation checks from the worked example, running at a reading pace on its nine lines, and on two further exports with their own limits and faults after each rest" />
  );
}
