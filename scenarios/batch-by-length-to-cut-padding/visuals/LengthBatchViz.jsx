import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import examplesJson from '../python/fixtures/examples.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './lengthBatchModel.js';

// The worked example's two ways of batching, played at a reading pace on its
// own twelve examples. The model (lengthBatchModel.js) runs the same functions
// as solution.py and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function LengthBatchViz() {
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
      ariaLabel="Twelve training examples drawn as bars whose length is their number of tokens, batched two ways. In file order, each batch of four holds a short and a long example, and 256 of 596 token positions are padding. Sorted by length first, examples of similar length share a batch, and 44 of 384 positions are padding, for the same 340 real tokens. The bars of the file grow to their lengths one after another; each box starts around the longest example of its batch and stretches over the batch before the padding grows out of the shorter bars; in the sort each bar travels from its row in the file to its place in the sorted order; and the padding of each batch travels into the total under its panel before that total drops in"
    />
  );
}
