import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import sweepJson from '../python/fixtures/sweep.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './logGridModel.js';

// A chart of the loss after twenty steps over the learning rate, on an
// axis of powers of ten from 0.00001 to 1: nearly flat at the left, down to
// a quarter near 0.02, and off the chart to the right of it. Six red
// squares are the trials of the sweep that shipped, equal steps apart: one
// at the far left and five crowded into the last power of ten. Six green
// squares are the trials of the rule, one for each power of ten, and the
// fourth lands at a loss of 0.33. A white mark shows the lowest point of
// the curve, and amber marks the twenty rates of the practice variation.
// Played at a reading pace. The model (logGridModel.js) is a JavaScript
// port of solution.py and really computes in the browser; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function LogGridViz() {
  const data = useMemo(() => JSON.parse(sweepJson), []);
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
      ariaLabel="A chart of the loss after twenty steps of training over the learning rate, with both axes in powers of ten. The loss starts at 50.50. From a rate of 0.00001 to 0.0001 it hardly falls; it is 1.22 at 0.001 and 0.33 at 0.01, reaches its lowest point of 0.25 near 0.018, and above 0.02 it blows up and leaves the chart. Six red squares are the trials of the sweep that shipped, at rates that are equal steps apart: 0.00001, 0.2, 0.4, 0.6, 0.8, and 1. Five of them lie in the last power of ten and end above the loss at the start, and the best loss is 48.54, at the lowest rate. Six green squares are the trials of the rule, at 0.00001, 0.0001, 0.001, 0.01, 0.1, and 1, one at every mark of the axis; two end above the start, and the best loss is 0.33, at 0.01. In the practice variation twenty rates are drawn at random: with the power of ten drawn they fall 3, 3, 6, 3, and 5 into the five powers of ten, and as the file ships all twenty fall into the last. In motion, the loss of each trial goes up from its row to its place on the chart, and a ring closes on what each result names."
    />
  );
}
