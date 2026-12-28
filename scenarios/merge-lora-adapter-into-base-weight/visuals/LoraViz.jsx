import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import matricesJson from '../python/fixtures/matrices.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './loraModel.js';

// The worked example's merge, played at a reading pace on its own matrices.
// The model (loraModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function LoraViz() {
  const data = useMemo(() => JSON.parse(matricesJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A three by two matrix B times a two by three matrix A is computed cell by cell into a three by three product, which is scaled by two and added to the frozen weight W to give the merged weight. For the input one, two, three the adapter during training and the merged weight both give 11, minus 0.5, and 2, while the merge that shipped, without the scale, gives 9, minus 0.75, and 3.5. For each cell of the product a token travels from each number of its row of B and its column of A, and the light slides from cell to cell; a copy of the product comes down to be scaled; tokens from W and from the scaled product meet in each row of the merged weight; and a token from each row of the merged weight travels to its output"
    />
  );
}
