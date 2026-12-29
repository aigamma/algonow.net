import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import scoresJson from '../python/fixtures/scores.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './scoreFusionModel.js';

// The worked example's seven chunks with their two scores, and the sum of
// the two as shipped and with the rule, played at a reading pace. The model
// (scoreFusionModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function ScoreFusionViz() {
  const data = useMemo(() => JSON.parse(scoresJson), []);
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
      ariaLabel="Seven chunks, c1 to c7, each with a keyword score and a vector similarity, and two bar charts of their sums. On the left the scores are added as they come: the bar of every chunk is nearly all keyword score, the part of the similarity is a sliver, and the first three chunks are c1, c2, and c3, the keyword order. On the right each list is brought to the scale from 0 to 1 before the sum: the two parts are of like size, and the first three chunks are c2, c1, and c6. The chunks that answer the question are c2 and c6. In motion, the rows drop in and white rings mark the chunks in both lists, the bars grow while rings mark the highest scores and the two ends of each scale, the sums and places drop in, the answer dots grow, rings mark the answers among the first three and the one left sixth, the bottom lines rise in, and the practice rings the names of its first three"
    />
  );
}
