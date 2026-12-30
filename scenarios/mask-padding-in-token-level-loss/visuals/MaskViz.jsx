import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchJson from '../python/fixtures/batch.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './maskModel.js';

// The worked example's two means, played at a reading pace on its own three
// sequences, then after each rest on two further batches. The model
// (maskModel.js) runs the same functions as solution.py and lays the steps on
// a timeline; the shared driver handles the canvas, the caption, and the step
// buttons.
export default function MaskViz() {
  const instances = useMemo(() => [JSON.parse(batchJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Three sequences of five, three, and two tokens drawn as rows of cells, padded first to a width of five and then to a width of eight. What shipped divides the sum of 7.00 by every position: 0.4667 at a width of five and 0.2917 at a width of eight. The masked mean divides by the ten real tokens and is 0.7000 at both widths. Each mean counts its cells with outlines that grow one cell at a time, and grows as a bar under its result. After each rest it pads further batches: two sequences of six and two tokens, padded with 0.0 to widths of six and eight, where what shipped falls from 0.5500 to 0.4125, the masked mean is 0.8250, and counting every sequence the same gives 0.6500, below it; then three sequences of four, one, and two tokens, padded with 1.0 to widths of four and seven, where what shipped falls from 0.4583 to 0.2619, the masked mean is 0.7857, and the practice gives 1.1167"
    />
  );
}
