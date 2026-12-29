import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './exactIdsModel.js';

// Six help chunks as rows of text with their similarity to a query about an
// error code: what shipped hands over the two most similar, the rule marks
// the identifiers, fades the chunks that do not hold the code of the query,
// and hands over the two most similar of the rest; then a second query with a
// code that no chunk holds, played at a reading pace. The model
// (exactIdsModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function ExactIdsViz() {
  const data = useMemo(() => JSON.parse(chunksJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace), [trace]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A query, What does error E-4012 mean, over a list of six help chunks, each with a bar for its similarity to the query. The most similar chunk, at 0.84, is about E-4021, and the second, at 0.82, is about E-4012. In the column for what shipped, those two are marked as handed over. The code of the query is green in the query and in the chunks 2, 3, and 6, and other codes are violet. The chunks 1, 4, and 5, which do not hold the code, are faded. In the column for the rule, the chunks 2 and 6 are marked as handed over. Below, a second query asks about E-4099: what shipped hands over the chunks 1 and 2 again, and by the rule no chunk holds E-4099, so none is handed over. In motion the chunks rise into their rows one after another as their bars grow, and what each way hands over rises in, the most similar chunk first; white rings close on the similarities, the query and the code of the first chunk handed over, red rings on what shipped hands over, green rings on the code of the query wherever it is marked and on what the rule hands over, violet rings on the other codes, and amber rings on the result of the practice variation"
    />
  );
}
