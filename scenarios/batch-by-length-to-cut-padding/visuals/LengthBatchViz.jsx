import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import examplesJson from '../python/fixtures/examples.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './lengthBatchModel.js';

// The worked example's two ways of batching, played at a reading pace on its
// own twelve examples, and after each rest on two further files of lengths
// (alternate-inputs.json), each traced by the Python suite. The model
// (lengthBatchModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function LengthBatchViz() {
  const instances = useMemo(() => [JSON.parse(examplesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twelve training examples drawn as bars whose length is their number of tokens, batched two ways. In file order, each batch of four holds a short and a long example, and 256 of 596 token positions are padding. Sorted by length first, examples of similar length share a batch, and 44 of 384 positions are padding, for the same 340 real tokens. The bars of the file grow to their lengths one after another; each box starts around the longest example of its batch and stretches over the batch before the padding grows out of the shorter bars; in the sort each bar travels from its row in the file to its place in the sorted order; and the padding of each batch travels into the total under its panel before that total drops in. After each rest it replays two further files: twelve examples in batches of five, where the last batch holds the two left over, and 201 of 536 positions are padding in file order against 86 of 421 sorted; then nine examples in batches of three, two of them 31 tokens long, which the sort keeps in file order, and 143 of 402 positions are padding in file order against 41 of 300 sorted"
    />
  );
}
