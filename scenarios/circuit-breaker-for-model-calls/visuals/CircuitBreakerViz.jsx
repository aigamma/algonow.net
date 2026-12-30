import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import callsJson from '../python/fixtures/calls.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './circuitBreakerModel.js';

// The worked example's circuit breaker, played at a reading pace on its own
// ten calls. The model (circuitBreakerModel.js) runs the same protect function
// as solution.py and lays the decisions on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons. After each rest the
// next run protects another script of calls (python/fixtures/alternate-inputs.json),
// then the lesson's own. Each one's trace, which the Python tests derive from
// the same functions, is in alternate-traces.json; only the tests read it.
export default function CircuitBreakerViz() {
  const instances = useMemo(() => [JSON.parse(callsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A circuit breaker passing, skipping, or trialling the worked example's ten calls to a model provider, call by call. After each rest it protects nine calls with a threshold of two, where a skipped call would have been answered, then eleven with a threshold of three, where a success resets the first run of failures"
    />
  );
}
