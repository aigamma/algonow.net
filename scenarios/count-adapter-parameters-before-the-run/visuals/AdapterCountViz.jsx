import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import layersJson from '../python/fixtures/layers.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './adapterCountModel.js';

// The worked example's ten layers, each with the adapter that the plan
// assumed for it and the adapter counted from its own shape, played at a
// reading pace. The model (adapterCountModel.js) runs the same functions as
// solution.py and lays the steps on a timeline. After each rest it plays two
// further models (alternate-inputs.json), each traced by the Python suite. The
// shared driver handles the canvas, the caption, the step buttons, and the
// change of input.
export default function AdapterCountViz() {
  const instances = useMemo(() => [JSON.parse(layersJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Ten layers of a small model, each with its shape and two bars: the adapter that the plan assumed, 16,384 parameters for every layer, and the adapter counted from the shape of the layer. For the four square layers the two bars are equal. For the four layers of 2048 by 512 the counted adapter is 40,960. For the head of 30,000 by 512 it is 488,192, a bar that runs across the picture. In all the plan said 147,456 parameters, and the count is 717,568. In motion, the rows drop in, the red estimate grows beside every layer at once, each green bar grows and its value drops in when it arrives, rings mark each row as it is counted, the lines at the bottom rise in under rings on their totals, and an amber ring shows how much of the bar of the head a rank of four keeps. After each rest the figure replays two further models. First, a multilingual model with a vocabulary of 100,000 and adapters of rank 8: the plan said 73,728 parameters and the count is 918,784, for the head of 100,000 by 512 alone has an adapter of 804,096, 98 times the estimate and 88 percent of all the adapters; with a rank of 2 for the head all adapters come to 315,712. Then a wider model, 1024 wide with a vocabulary of 16,000 and adapters of rank 4, whose two layers of 4096 by 1024 get no adapter: the plan said 57,344 and the count is 141,824, and the head's adapter of 68,096 is 8 times the estimate and 48 percent of all the adapters; with a rank of 2 for the head all adapters come to 107,776"
    />
  );
}
