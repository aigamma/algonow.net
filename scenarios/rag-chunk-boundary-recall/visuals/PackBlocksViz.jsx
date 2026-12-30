import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import blocksJson from '../python/fixtures/blocks.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './packBlocksModel.js';

// The worked example's loop, played at a reading pace on its own five blocks.
// The model (packBlocksModel.js) runs the same loop as solution.py on the same
// records and lays the decisions on a timeline; the shared driver handles the
// canvas, the live caption, the step buttons, the ?viz-t= deep link, and the
// site's motion preference (calm plays once and rests two minutes before
// repeating, slow stretches every movement, still paints the finished state).
// After each rest the next run plays another input: two further sets of five
// blocks (python/fixtures/alternate-inputs.json, each traced by the Python
// tests from the same solution), then the lesson's own again.
export default function PackBlocksViz() {
  const instances = useMemo(() => [JSON.parse(blocksJson), ...JSON.parse(alternatesJson).map((alternate) => alternate.input)].map((data) => {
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
      ariaLabel="The packing loop from the worked example, running at a reading pace on its five blocks, and on two further sets of blocks after each rest"
    />
  );
}
