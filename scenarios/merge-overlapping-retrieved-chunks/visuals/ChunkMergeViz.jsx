import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import hitsJson from '../python/fixtures/hits.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './chunkMergeModel.js';

// The worked example's merge, played at a reading pace on its own two
// documents and five hits, then after each rest on two further sets of
// hits. The model (chunkMergeModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function ChunkMergeViz() {
  const instances = useMemo(() => [JSON.parse(hitsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Two documents drawn as strips of words, with five retrieved windows of eight words as bars above them. Three windows of the first document overlap, so eight of the forty words they hold would be sent twice. Below the strips the windows are merged into three spans, one of them sixteen words long, which hold thirty two words with none repeated. The windows of each span fall into the merged row while its bar reaches out over them, and both prompts are laid out word by word against the budget. After each rest it replays further hits: six windows of six words that overlap by three, four of them neighbours in a manual whose nine shared words would be sent twice, merged into three passages of twenty seven words, where what shipped drops the window from the memo and the practice bridges gaps of three words; then four windows of ten words that overlap by five, two of them neighbours in a policy whose five shared words would be sent twice, where what shipped drops its last window and the practice bridges gaps of five words into one passage over the whole policy"
    />
  );
}
