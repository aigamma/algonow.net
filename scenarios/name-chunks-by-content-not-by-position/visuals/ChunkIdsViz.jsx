import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './chunkIdsModel.js';

// The worked example's document before and after an edit, with an arrow from
// each gold chunk to what its id points at afterwards: straight across for an
// id made from the place, and to wherever the same text stands for an id made
// from the content, played at a reading pace. The model (chunkIdsModel.js)
// runs the same functions as solution.py and lays the steps on a timeline;
// the shared driver handles the canvas, the caption, and the step buttons.
export default function ChunkIdsViz() {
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
      ariaLabel="A handbook of six chunks on the left, five of them the gold chunks of five questions, and the same handbook after an edit on the right, with one new sentence in the second place and one changed sentence, seven chunks in all. Arrows by place run straight across: only the first reaches the same text, and four reach another text. Arrows by content run to wherever the same text stands now, one place lower for three of them: four reach the same text, and the gold chunk whose text was changed is marked as gone. In motion the chunks below the new sentence slide down one place, each arrow grows from its gold chunk, and rings close on the text that it reaches."
    />
  );
}
