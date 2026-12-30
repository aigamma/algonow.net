import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import docsJson from '../python/fixtures/docs.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './invertedIndexModel.js';

// The worked example's index build and queries, played at a reading pace on
// its own five documents. The model (invertedIndexModel.js) runs the same
// tokenize, build_index, and and_query as solution.py and lays the documents
// and queries on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the next run plays another
// five documents with their own queries (python/fixtures/alternate-inputs.json),
// then the lesson's own. Each one's trace, which the Python tests derive from
// the same functions, is in alternate-traces.json; only the tests read it.
export default function InvertedIndexViz() {
  const instances = useMemo(() => [JSON.parse(docsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="An inverted index built from the worked example's five documents one document at a time, then three AND queries answered by intersecting posting lists, and after each rest two other sets of five documents with their own queries"
    />
  );
}
