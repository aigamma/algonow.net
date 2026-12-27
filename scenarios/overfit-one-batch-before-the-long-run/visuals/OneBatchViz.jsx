import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchJson from '../python/fixtures/batch.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './oneBatchModel.js';

// The loss on one batch over 300 steps, for the step that shipped and for
// the step repaired: a flat red line at 0.693, and a green curve that falls
// under the bar, played at a reading pace. The model (oneBatchModel.js) is a
// JavaScript port of solution.py and really trains the small model in the
// browser; the shared driver handles the canvas, the caption, and the step
// buttons.
export default function OneBatchViz() {
  const data = useMemo(() => JSON.parse(batchJson), []);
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
      ariaLabel="A plot of the loss on one batch of eight examples over 300 steps of training on that batch alone. The loss runs upward from 0 to 0.8, and a bar is drawn at 0.10. Both loops begin at 0.693. The red line, for the step that shipped, is level at 0.693 from the first step to the last: stop. The green curve, for the step repaired, falls to 0.445 after 10 steps, 0.126 after 75, and 0.041 after 300, under the bar: go. A table at the right lists the loss of both after 0, 1, 10, 25, 75, 150, and 300 steps"
    />
  );
}
