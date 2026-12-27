import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import documentsJson from '../python/fixtures/documents.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './chunkSyncModel.js';

// Two lists with a row for each chunk: the index as it shipped on the left
// and the index with the rule on the right. The chunks of the night before
// come first, then the chunks of tonight are written over them. As shipped
// the four chunks of text that is gone stay, and turn red; with the rule
// their rows say removed. A mark stands before the two chunks that the
// question finds in each index. Played at a reading pace. The model
// (chunkSyncModel.js) is a JavaScript port of solution.py and really keeps
// both indexes in the browser; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function ChunkSyncViz() {
  const data = useMemo(() => JSON.parse(documentsJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A picture with two lists of ten rows, one row for each chunk: its name and its text. The left list is the index as it shipped. It first holds the nine chunks of the night before. Then the chunks of tonight are written: three of refunds, of which the second now says that refunds are possible within 30 days, and three of exports, one of them new. The fourth and fifth chunk of refunds and both chunks of trials stay as they were, and turn red: they are from text that is gone. A mark stands before the two chunks that the question about the refund window finds: the second chunk of refunds, with 30 days, and the fourth, in red, with 60 days. The right list is the index with the rule. It has the same six chunks of today, and the word removed in the four rows of the old chunks. Its marks stand before the second and the first chunk of refunds. Three lines at the bottom give the results, and a last line gives the practice variation"
    />
  );
}
