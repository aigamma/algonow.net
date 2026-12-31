import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import refundsJson from '../python/fixtures/refunds.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './idempotentCallModel.js';

// The worked example's two servers, played at a reading pace on its own eight
// refunds, and after each rest on two further sets of refunds
// (alternate-inputs.json), each traced by the Python suite. The model
// (idempotentCallModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function IdempotentCallViz() {
  const instances = useMemo(() => [JSON.parse(refundsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Eight refunds sent to a tool over a network that lost four replies, so the client sent twelve requests. A server that pays on every request makes twelve payments, 459.25, which is 181.75 too much. A server that keeps its reply under the key of each refund makes eight payments, 277.50, and answers the four repeats from its record. Every request travels along its row to the server, where what shipped pays it each time and the key pays it once. After each rest it replays two further sets of refunds: six refunds, two of them sent three times and one twice, so that what shipped makes 11 payments, 273.94, which is 87.96 too much, where the keys make 6, 185.98; then five refunds, one of them sent three times, where what shipped pays 313.99 for 263.99 owed"
    />
  );
}
