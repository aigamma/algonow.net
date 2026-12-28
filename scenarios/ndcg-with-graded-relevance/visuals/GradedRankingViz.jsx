import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import queriesJson from '../python/fixtures/queries.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './gradedRankingModel.js';

// The worked example's score for one query, rank by rank, and then all four
// queries, played at a reading pace. The model (gradedRankingModel.js) runs
// the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function GradedRankingViz() {
  const data = useMemo(() => JSON.parse(queriesJson), []);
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
      ariaLabel="For one query, three rows of five graded results by rank: the best possible order with grades 2, 1, 1, 0, 0, the old ranker with 2, 1, 0, 0, 0, and the new ranker with 1, 1, 0, 2, 0. Under each result stands what it adds: its gain divided by the discount of its rank. The sums are 4.13, 3.63, and 2.92, so the old ranker scores 0.88 and the new one 0.71, while both have a reciprocal rank of 1.00. A table of four queries follows: MRR goes from 0.81 to 1.00, and nDCG at 5 goes from 0.82 down to 0.68. Each result's part grows onto its row's sum bar, and the best order's sum falls onto each ranker's bar as an outline whose filled share is the score"
    />
  );
}
