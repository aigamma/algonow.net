import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './ensembleModel.js';

// The worked example's averaging, played at a reading pace on its own six
// tickets. The model (ensembleModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the figure averages further
// tickets (alternate-inputs.json), each traced by the lesson's Python in
// alternate-traces.json: five billing, login and outage tickets, where teacher
// c rescues a ticket that teacher a gets wrong, then six bug, feature and
// question tickets, where on one the teachers split three ways, so a vote
// falls to the earliest label while the average weighs how sure each one is.
export default function EnsembleViz() {
  const instances = useMemo(() => [JSON.parse(ticketsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Six support tickets, each with a row of three probabilities from each of three teachers, averaged column by column into one soft label, and compared with each teacher alone and with a vote of their top labels: each teacher is right on four of six, the vote on four, and the averaged rows on five. For each column an amber band slides into place and the three values travel down into the averaged row, where their mean is written. After each rest it averages further tickets: five where teacher c rescues a ticket that teacher a gets wrong, and the averaged rows are right on four of five, and six where on one the teachers split three ways, so a vote falls to the earliest label, and the averaged rows are right on five of six"
    />
  );
}
