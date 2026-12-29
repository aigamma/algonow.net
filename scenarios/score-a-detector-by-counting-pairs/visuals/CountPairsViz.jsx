import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './countPairsModel.js';

// Two versions of a detector, each on a line from the score 0 to the
// score 1: the urgent tickets over the line, the others under it, and a
// bar at the threshold. Then a grid for each version, one cell for every
// pair of an urgent ticket and one that is not. Then each bar moves to
// the threshold that suits its version best. Played at a reading pace.
// The model (countPairsModel.js) is a JavaScript port of solution.py and
// really counts the pairs in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function CountPairsViz() {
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
      ariaLabel="A picture of two versions of a detector that scores support tickets for urgency, on the same twelve tickets, four of them urgent. Each version has a line from the score 0 to the score 1, with the urgent tickets drawn over the line and the others under it, and a bar at the threshold 0.50. Under version A three urgent tickets are right of the bar, together with one ticket that is not urgent, so two tickets are wrong and 10 of 12 are right. Under version B every ticket is left of the bar, so the four urgent ones are wrong and 8 of 12 are right. Then a grid fills for each version, with one cell for every pair of an urgent ticket and one that is not, 32 in all: version A has 26.5 green cells, one of them half green for a tie, and version B has 31. Then each bar moves to the threshold that suits its version best: at 0.55 version A is still right for 10, and at 0.30 version B is right for 11. Two lines of text give the tickets in the order of their scores, and a last line the practice variation with tickets in two queues. In motion, each ticket fades and rises in after the one before it, the lines grow from their left and the bars down from their top, each cell of the pairs fades and rises in, the bars ease toward the thresholds that suit them, rings close on the tickets that the threshold of 0.50 gets wrong, on the share of the pairs, and on what each version gets right at its own threshold, and every text rises in."
    />
  );
}
