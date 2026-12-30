import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import matricesJson from '../python/fixtures/matrices.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './loraModel.js';

// The worked example's merge, played at a reading pace on its own matrices.
// The model (loraModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons. After each rest the figure merges further adapters
// (alternate-inputs.json), each traced by the lesson's Python in
// alternate-traces.json: a rank 1 adapter with a scale of 4.0, of which the
// merge that shipped applies a quarter, then a rank 2 adapter on a 2 by 3
// weight with a scale of 0.5, of which it applies twice.
export default function LoraViz() {
  const instances = useMemo(() => [JSON.parse(matricesJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="A three by two matrix B times a two by three matrix A is computed cell by cell into a three by three product, which is scaled by two and added to the frozen weight W to give the merged weight. For the input one, two, three the adapter during training and the merged weight both give 11, minus 0.5, and 2, while the merge that shipped, without the scale, gives 9, minus 0.75, and 3.5. For each cell of the product a token travels from each number of its row of B and its column of A, and the light slides from cell to cell; a copy of the product comes down to be scaled; tokens from W and from the scaled product meet in each row of the merged weight; and a token from each row of the merged weight travels to its output. After each rest it merges further adapters: one of rank 1 with a scale of 4, where the adapter and the merged weight give 8, minus 10, and 14 and the merge that shipped applies a quarter of the adapter, giving 4.25, minus 2.5, and 6.5; then one of rank 2 on a weight of two outputs and three inputs with a scale of 0.5, where both give minus 0.5 and 4 and the merge that shipped applies twice the adapter, giving 0 and 3"
    />
  );
}
