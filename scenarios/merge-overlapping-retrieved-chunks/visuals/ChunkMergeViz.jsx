import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import hitsJson from '../python/fixtures/hits.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './chunkMergeModel.js';

// The worked example's merge, played at a reading pace on its own two
// documents and five hits. The model (chunkMergeModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function ChunkMergeViz() {
  const data = useMemo(() => JSON.parse(hitsJson), []);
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
      ariaLabel="Two documents drawn as strips of words, with five retrieved windows of eight words as bars above them. Three windows of the first document overlap, so eight of the forty words they hold would be sent twice. Below the strips the windows are merged into three spans, one of them sixteen words long, which hold thirty two words with none repeated. The windows of each span fall into the merged row while its bar reaches out over them, and both prompts are laid out word by word against the budget"
    />
  );
}
