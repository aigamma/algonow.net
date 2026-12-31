import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import queriesJson from '../python/fixtures/queries.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './gradedRankingModel.js';

// The worked example's score for one query, rank by rank, and then all four
// queries, played at a reading pace on the lesson's own queries, and after
// each rest on two further inputs (alternate-inputs.json), each traced by the
// Python suite. The model (gradedRankingModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, the step buttons, and the change of input.
export default function GradedRankingViz() {
  const instances = useMemo(() => [JSON.parse(queriesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="For one query, three rows of five graded results by rank: the best possible order with grades 2, 1, 1, 0, 0, the old ranker with 2, 1, 0, 0, 0, and the new ranker with 1, 1, 0, 2, 0. Under each result stands what it adds: its gain divided by the discount of its rank. The sums are 4.13, 3.63, and 2.92, so the old ranker scores 0.88 and the new one 0.71, while both have a reciprocal rank of 1.00. A table of four queries follows: MRR goes from 0.81 to 1.00, and nDCG at 5 goes from 0.82 down to 0.68. Each result's part grows onto its row's sum bar, and the best order's sum falls onto each ranker's bar as an outline whose filled share is the score. After each rest the figure plays a further input: a developer docs search, whose first query, rotate an api key, has the best possible grades 2, 1, 1, 1, 0, the old ranker 2, 0, 1, 0, 1, and the new ranker 1, 1, 1, 0, 2, with the page that answers at rank 5, so the old ranker scores 0.85 and the new one 0.72, while over four queries MRR goes from 0.75 to 1.00 and nDCG at 5 from 0.80 down to 0.69. Then a travel help center, whose first query, cancel my booking, has the best possible grades 2, 1, 0, 0, 0, the old ranker 2, 0, 0, 1, 0, and the new ranker 1, 0, 2, 0, 0, with the page that answers at rank 3, so the old ranker scores 0.94 and the new one 0.69, while MRR goes from 0.71 to 1.00 and nDCG at 5 from 0.78 down to 0.65"
    />
  );
}
