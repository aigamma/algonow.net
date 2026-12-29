import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './ensembleModel.js';

// The worked example's averaging, played at a reading pace on its own six
// tickets. The model (ensembleModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function EnsembleViz() {
  const data = useMemo(() => JSON.parse(ticketsJson), []);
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
      ariaLabel="Six support tickets, each with a row of three probabilities from each of three teachers, averaged column by column into one soft label, and compared with each teacher alone and with a vote of their top labels: each teacher is right on four of six, the vote on four, and the averaged rows on five. For each column an amber band slides into place and the three values travel down into the averaged row, where their mean is written"
    />
  );
}
