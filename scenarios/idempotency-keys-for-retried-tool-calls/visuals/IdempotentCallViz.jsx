import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import refundsJson from '../python/fixtures/refunds.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './idempotentCallModel.js';

// The worked example's two servers, played at a reading pace on its own eight
// refunds. The model (idempotentCallModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function IdempotentCallViz() {
  const data = useMemo(() => JSON.parse(refundsJson), []);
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
      ariaLabel="Eight refunds sent to a tool over a network that lost four replies, so the client sent twelve requests. A server that pays on every request makes twelve payments, 459.25, which is 181.75 too much. A server that keeps its reply under the key of each refund makes eight payments, 277.50, and answers the four repeats from its record. Every request travels along its row to the server, where what shipped pays it each time and the key pays it once"
    />
  );
}
