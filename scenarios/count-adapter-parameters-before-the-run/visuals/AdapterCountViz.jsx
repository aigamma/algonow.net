import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import layersJson from '../python/fixtures/layers.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './adapterCountModel.js';

// The worked example's ten layers, each with the adapter that the plan
// assumed for it and the adapter counted from its own shape, played at a
// reading pace. The model (adapterCountModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function AdapterCountViz() {
  const data = useMemo(() => JSON.parse(layersJson), []);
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
      ariaLabel="Ten layers of a small model, each with its shape and two bars: the adapter that the plan assumed, 16,384 parameters for every layer, and the adapter counted from the shape of the layer. For the four square layers the two bars are equal. For the four layers of 2048 by 512 the counted adapter is 40,960. For the head of 30,000 by 512 it is 488,192, a bar that runs across the picture. In all the plan said 147,456 parameters, and the count is 717,568. In motion, the rows drop in, the red estimate grows beside every layer at once, each green bar grows and its value drops in when it arrives, rings mark each row as it is counted, the lines at the bottom rise in under rings on their totals, and an amber ring shows how much of the bar of the head a rank of four keeps"
    />
  );
}
