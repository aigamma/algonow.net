import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './streamModel.js';

// The worked example's line buffer, played at a reading pace on its own six
// chunks. The model (streamModel.js) runs the same reader as solution.py and
// lays the chunks on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the figure plays a further
// stream (alternate-inputs.json), each traced by the lesson's Python in
// alternate-traces.json: five chunks where what shipped crashes on half an
// event, then six chunks where one chunk releases an event and keeps the start
// of the next waiting. The model draws from the trace as well as the scene,
// and the player hands its one draw function only a scene, so each input's
// scenes carry their own trace.
export default function StreamViz() {
  const instances = useMemo(() => [JSON.parse(chunksJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => ({ ...sceneAt(timeline, trace, seconds), trace }) };
  }), []);
  const draw = useMemo(() => (ctx, scene) => drawScene(ctx, scene, scene.trace), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={draw}
      ariaLabel="Six network chunks appended to a buffer one at a time, complete lines released into an event log, and the streamed reply assembled from the text deltas. Each chunk glides down into the buffer, each released line slides from the buffer into its row of the log, and each new delta drops into the reply. After each rest it reads a further stream: five chunks where what shipped crashes on half an event, then six chunks where one chunk releases an event and keeps the start of the next waiting"
    />
  );
}
