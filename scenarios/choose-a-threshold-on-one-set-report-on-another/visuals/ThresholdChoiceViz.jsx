import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './thresholdChoiceModel.js';

// The worked example's 24 tickets on two lines of scores, one for the part
// that the threshold is chosen on and one for the part that it is reported
// on, with the right decisions of nine thresholds and the thresholds that
// each way keeps, played at a reading pace. The model
// (thresholdChoiceModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function ThresholdChoiceViz() {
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
      ariaLabel="24 tickets as dots on two lines of scores from 0 to 1: the first twelve, on which a threshold is chosen, and the other twelve, on which it is reported. Under the lines stand the right decisions of nine thresholds on all 24 tickets, on the first twelve, and on the other twelve. As shipped, the threshold 0.5 is best on all 24 with 20 right, and 83.3 percent is reported on the same tickets. With the rule, 0.7 is best on the first twelve with 11 right, and on the other twelve it decides 8 of 12 rightly, 66.7 percent, with four tickets ringed as wrong"
    />
  );
}
