import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import namesJson from '../python/fixtures/names.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './layerRatesModel.js';

// Fourteen parameters of a model, from the classifier down to the embeddings,
// each with two bars for its learning rate: as shipped, where the number of
// the layer is one character of the name, and by the rule, where it is the
// third part of the name read as a whole number, played at a reading pace.
// The model (layerRatesModel.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function LayerRatesViz() {
  const data = useMemo(() => JSON.parse(namesJson), []);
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
      ariaLabel="Fourteen names of parameters, from classifier.weight at the top through encoder layers 11 down to 0 to embeddings.word.weight at the bottom, each with two bars for its learning rate in millionths. In each name of a layer a red line lies under the character at place 14, and a green frame is around the third part of the name; for layers 10 and 11 the red line is under the 1 only, and the frame is around both digits. The bars as shipped fall from 100.00 for the classifier to 8.59 for layers 11 and 10, in red, then jump to 51.20 for layer 9 and fall again to 5.50 for the embeddings. The bars by the rule fall evenly: 100.00, 80.00, 64.00, 51.20, and so on, each 0.8 times the one above it"
    />
  );
}
