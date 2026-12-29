import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchJson from '../python/fixtures/batch.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './firstLossModel.js';

// A table with the chance that the fresh model gives to the right class of
// each example and the loss of that example, and under it an axis of loss.
// On the axis the six losses are laid end to end, which is the sum that
// shipped, and one bar is their mean. A band marks a tenth each way of the
// loss of a model that knows nothing: the mean ends inside it, and the sum
// far outside. Played at a reading pace. The model (firstLossModel.js) is a
// JavaScript port of solution.py and really works the losses out in the
// browser; the shared driver handles the canvas, the caption, and the step
// buttons.
export default function FirstLossViz() {
  const data = useMemo(() => JSON.parse(batchJson), []);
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
      ariaLabel="A picture with a table and an axis. The table has six examples of one batch. For each it gives the chance that the fresh model gives to the right class, between 0.323 and 0.337, and the loss of that example, between 1.089 and 1.129. Under the table is an axis of loss from 0 to 7. A narrow band on the axis marks a tenth each way of 1.099, the logarithm of 3, which is the loss of a model that knows nothing. In the upper row of the axis the six losses are laid end to end in red: that is the loss as it shipped, a sum of 6.659, and it ends far to the right of the band, at 6.06 times 1.099, with the word stop. In the lower row one green bar is the mean of the six losses, 1.110, and it ends inside the band, with the word go. Three lines say what the check costs, what else it finds, and what it does not find. Three lines at the bottom give the results, and a last line gives the practice variation. In motion, each column of the table rises into its place, the axis grows from its left as its numbers rise in and the band opens from its middle, each loss is laid as a box that grows from where the one before ends, the bar of the mean grows, and rings close on the band, on the end of the sum, and on the end of the mean."
    />
  );
}
