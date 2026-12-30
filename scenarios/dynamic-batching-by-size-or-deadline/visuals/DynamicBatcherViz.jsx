import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import arrivalsJson from '../python/fixtures/arrivals.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './dynamicBatcherModel.js';

// The worked example's batcher, played at a reading pace on its own nine
// arrivals. The model (dynamicBatcherModel.js) runs the same batch function as
// solution.py and lays the joins and flushes on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons. After each rest the
// next run batches another set of arrivals (python/fixtures/alternate-inputs.json),
// then the lesson's own. Each one's trace, which the Python tests derive from
// the same functions, is in alternate-traces.json; only the tests read it.
export default function DynamicBatcherViz() {
  const instances = useMemo(() => [JSON.parse(arrivalsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A dynamic batcher collecting the worked example's nine requests into three model calls, arrival by arrival. After each rest it batches nine search queries at most three per call, where two batches fill up, then nine requests at most five per call, where no batch fills and every one goes by deadline"
    />
  );
}
