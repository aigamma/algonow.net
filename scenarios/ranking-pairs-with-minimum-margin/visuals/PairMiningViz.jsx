import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import scoresJson from '../python/fixtures/scores.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './pairMiningModel.js';

// The worked example's pairs, played at a reading pace on its own eight
// scored passages. The model (pairMiningModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function PairMiningViz() {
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
      ariaLabel="Two triangular grids, one for each query, with a cell for every pair of its passages showing how far apart the teacher scored them: ten pairs for the first query and three for the second. Three pairs are 0.02 or 0.03 apart, closer than the 0.06 by which two scores can move between runs. With a margin of at least 0.10, ten pairs are kept and those three are left out. The passages move into the order of their scores first, every cell grows a bar as long as its margin, and a tick at the minimum margin shows that the bars of the three pairs left out stop short of it"
    />
  );
}
