import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './lruCacheModel.js';

// The worked example's cache, played at a reading pace on its own nine
// requests. The model (lruCacheModel.js) runs the same key normalization and
// the same hit, miss, and eviction logic as solution.py and lays the requests
// on a timeline; the shared driver handles the canvas, the caption, and the
// step buttons. After each rest the next run handles another stream of
// requests (python/fixtures/alternate-inputs.json), then the lesson's own.
// Each one's trace, which the Python tests derive from the same functions, is
// in alternate-traces.json; only the tests read it.
export default function LruCacheViz() {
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
      ariaLabel="A least-recently-used cache of three answers handling the worked example's nine requests, one request at a time. After each rest it handles nine deploy questions with a cache of two answers, then ten billing questions with a cache of three"
    />
  );
}
