import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './dedupeModel.js';

// The worked example's normalize and dedupe, played at a reading pace on its
// own eight records. The model (dedupeModel.js) runs the same functions as
// solution.py on the same records and lays the decisions on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons. After
// each rest the next run plays another export of eight records with its own
// evaluation prompts (python/fixtures/alternate-inputs.json), then the lesson's
// own. Each one's trace, which the Python tests derive from the same functions,
// is in alternate-traces.json; only the tests read it, so the page stays small.
export default function DedupeViz() {
  const instances = useMemo(() => [JSON.parse(recordsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz width={W} height={H} stepMs={STEP_MS} instances={instances} drawScene={drawScene}
      ariaLabel="The normalized-key deduplication from the worked example, running at a reading pace on its eight records. In motion, each key glides into the set under a ring, green when new and red when already seen, each repeat draws a red link back to its twin, the evaluation links are drawn in amber, and the practice tags each overlap in turn as its chip rises out of the kept list. After each rest it plays two other exports of eight records with their own evaluation prompts" />
  );
}
