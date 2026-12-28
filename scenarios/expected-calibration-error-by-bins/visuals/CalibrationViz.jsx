import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import predictionsJson from '../python/fixtures/predictions.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './calibrationModel.js';

// The worked example's calibration table, played at a reading pace on its own
// twelve predictions. The model (calibrationModel.js) runs the same functions
// as solution.py and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function CalibrationViz() {
  const data = useMemo(() => JSON.parse(predictionsJson), []);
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
      ariaLabel="Twelve predictions plotted by confidence, right ones at the top and wrong ones at the bottom, over a diagonal that marks a calibrated model. One bin for everything gives a mean confidence of 0.667 and a share right of 0.667, a gap of 0.000. Five bins show a share right of 0.750 where the confidence is 0.450, 0.750 where it is 0.675, and 0.500 where it is 0.875, for an expected calibration error of 0.250. Each prediction moves from the diagonal to its outcome, each bin bar rises to its share right, and in the practice the dividers slide to the cuts of equal-count bins"
    />
  );
}
