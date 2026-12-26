import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import examplesJson from '../python/fixtures/examples.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './tokenMeanLossModel.js';

// The worked example's ten examples as columns, as wide as their tokens and
// as high as their mean loss, put into batches of four, of one, and of ten,
// with the two averages as lines across them, played at a reading pace. The
// model (tokenMeanLossModel.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function TokenMeanLossViz() {
  const data = useMemo(() => JSON.parse(examplesJson), []);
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
      ariaLabel="Ten examples in three batches, drawn as bars that are as wide as their tokens and as high as their mean loss: 46 tokens at 2.88, 224 tokens at 2.14, and 380 tokens at 1.87. A dotted line marks the mean of the three batch means, 2.2943, which is what shipped. A solid line marks the mean loss of a token, 2.0334. A table gives both for three batch sizes: 2.4300 and 2.0334 for batches of 1, 2.2943 and 2.0334 for batches of 4, and 2.0334 twice for one batch of 10"
    />
  );
}
