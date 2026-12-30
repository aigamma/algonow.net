import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import documentsJson from '../python/fixtures/documents.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './ingestDiffModel.js';

// The worked example's plan, played at a reading pace on its own documents.
// The model (ingestDiffModel.js) runs the same comparison as solution.py on the
// recorded hashes and lays the decisions on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons. After each rest the
// next run plays another night's export (python/fixtures/alternate-inputs.json),
// then the lesson's own. Each one's trace, which the Python tests derive from
// the same functions, is in alternate-traces.json; only the tests read it.
export default function IngestDiffViz() {
  const instances = useMemo(() => [JSON.parse(documentsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="The nightly ingest plan from the worked example: each document hashed, compared with the previous manifest, and marked unchanged, changed, new, or deleted. In motion, the rows drop in and amber rings pass over the export, each hash rises in and glides to its manifest row where a ring closes on the hash it was compared with, the decision badges drop in, the plan items drop in one by one while rings mark the two equal hashes, and the practice link grows along its curve as the move replaces the deletion. After each rest it plays two other nights: one with two edits and a moved page, one with an edit and a page rewritten under a new id, which is no move"
    />
  );
}
