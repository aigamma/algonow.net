import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './tokenBucketModel.js';

// The worked example's token bucket, played at a reading pace on its own eight
// arrivals. The model (tokenBucketModel.js) runs the same admit function as
// solution.py and lays the decisions on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons. After each rest the next run
// plays other arrivals with their own tenants, capacity, and rate
// (python/fixtures/alternate-inputs.json), then the lesson's own. Each one's
// trace, which the Python tests derive from the same functions, is in
// alternate-traces.json; only the tests read it.
export default function TokenBucketViz() {
  const instances = useMemo(() => [JSON.parse(requestsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A token bucket admitting or rejecting the worked example's eight requests, arrival by arrival, and after each rest two other bursts with their own tenants, capacity, and rate"
    />
  );
}
