import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import resultsJson from '../python/fixtures/results.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './sliceAccuracyModel.js';

// The worked example's three comparisons, played at a reading pace on its own
// four rows of counts, then after each rest on two further sets of counts. The
// model (sliceAccuracyModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function SliceAccuracyViz() {
  const instances = useMemo(() => [JSON.parse(resultsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Three bar charts comparing two prompts. Over everything at once prompt B has 67.5 percent and prompt A 52.5. Slice by slice prompt A is ahead, 90 to 80 percent on billing tickets and 40 to 30 on outage tickets. Two strips show why: prompt A was run on 25 percent billing tickets and prompt B on 75 percent. On one mix of 60 percent billing and 40 percent outage, prompt A has 70 percent and prompt B 60. The bars grow up from their axes, the strips sweep out, and for the common mix each slice bar, cut to its share of the mix, flies over and stacks into the bar; a green measure shows the same ten point gap in each slice and on the mix. After each rest it replays further counts: prompt V2, run on 25 tickets, 80 percent of them refund requests, beats V1, run on 100, 40 percent refunds, by 7 points overall, while V1 is ahead by 15 points on refund and on fraud tickets and on a mix of 70 percent refunds; then prompt New, run on 100 tickets, 70 percent of them invoice questions, beats Old, run on 25, 20 percent invoices, by 5 points, while Old is ahead by 20 points on crash and on invoice tickets and on a mix of 65 percent crashes"
    />
  );
}
