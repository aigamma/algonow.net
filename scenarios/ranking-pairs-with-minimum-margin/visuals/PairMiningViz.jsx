import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import scoresJson from '../python/fixtures/scores.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './pairMiningModel.js';

// The worked example's pairs, played at a reading pace on its own eight
// scored passages, then after each rest on two further sets of scores. The
// model (pairMiningModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function PairMiningViz() {
  const instances = useMemo(() => [JSON.parse(scoresJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Two triangular grids, one for each query, with a cell for every pair of its passages showing how far apart the teacher scored them: ten pairs for the first query and three for the second. Three pairs are 0.02 or 0.03 apart, closer than the 0.06 by which two scores can move between runs. With a margin of at least 0.10, ten pairs are kept and those three are left out. The passages move into the order of their scores first, every cell grows a bar as long as its margin, and a tick at the minimum margin shows that the bars of the three pairs left out stop short of it. After each rest it replays further scores: seven passages of two queries, where a wobble of 0.02 puts two pairs, 0.03 and 0.02 apart, inside the 0.04 by which two scores can move, a margin of 0.05 keeps the other seven, and the practice keeps one pair for each query; then seven passages of a query with five and a query with two, where a wobble of 0.05 puts four pairs inside 0.10, a margin of 0.15 keeps the other seven, six of them from the first query, and the practice keeps two and one"
    />
  );
}
