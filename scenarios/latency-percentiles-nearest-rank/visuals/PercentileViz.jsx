import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import latenciesJson from '../python/fixtures/latencies.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './percentileModel.js';

// The worked example's percentiles, played at a reading pace on its own two
// deployments. The model (percentileModel.js) runs the same percentile
// function as solution.py and lays the picks on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons. After each rest the
// figure plays a further pair of deployments (alternate-inputs.json), each
// traced by the lesson's Python in alternate-traces.json: a canary release
// whose one slow request in twenty only p99 reaches, then ten samples each,
// where p95 and p99 are both the maximum.
export default function PercentileViz() {
  const instances = useMemo(() => [JSON.parse(latenciesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Two deployments' twenty latency samples sorted, with the median, ninety-fifth, and ninety-ninth percentiles picked by rank and the means drawn for comparison. After each rest it compares a stable deployment with a canary whose one slow request in twenty only the ninety-ninth percentile reaches, then a dedicated and a shared deployment with ten samples each, where the ninety-fifth and ninety-ninth percentiles are both the maximum"
    />
  );
}
