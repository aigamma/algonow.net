import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchJson from '../python/fixtures/batch.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './maskModel.js';

// The worked example's two means, played at a reading pace on its own three
// sequences. The model (maskModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function MaskViz() {
  const data = useMemo(() => JSON.parse(batchJson), []);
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
      ariaLabel="Three sequences of five, three, and two tokens drawn as rows of cells, padded first to a width of five and then to a width of eight. What shipped divides the sum of 7.00 by every position: 0.4667 at a width of five and 0.2917 at a width of eight. The masked mean divides by the ten real tokens and is 0.7000 at both widths. Each mean counts its cells with outlines that grow one cell at a time, and grows as a bar under its result"
    />
  );
}
