import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './cosineRankModel.js';

// The worked example's scoring and ranking, played at a reading pace on its
// own five chunks. The model (cosineRankModel.js) runs the same dot, norm,
// cosine, and rank_chunks as solution.py and lays the chunks on a timeline;
// the shared driver handles the canvas, the caption, and the step buttons.
// After each rest the next run plays another question with its own five
// chunks and minimum (python/fixtures/alternate-inputs.json), then the lesson's
// own. Each one's trace, which the Python tests derive from the same
// functions, is in alternate-traces.json; only the tests read it.
export default function CosineRankViz() {
  const instances = useMemo(() => [JSON.parse(chunksJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Five runbook chunks scored against a query by dot product and by cosine similarity, then sorted into cosine order with the top three kept, and after each rest two other questions with their own chunks"
    />
  );
}
