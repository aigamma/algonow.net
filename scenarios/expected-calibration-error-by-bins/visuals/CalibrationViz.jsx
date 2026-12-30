import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import predictionsJson from '../python/fixtures/predictions.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './calibrationModel.js';

// The worked example's calibration table, played at a reading pace on its own
// twelve predictions, then after each rest on two further sets of predictions.
// The model (calibrationModel.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function CalibrationViz() {
  const instances = useMemo(() => [JSON.parse(predictionsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twelve predictions plotted by confidence, right ones at the top and wrong ones at the bottom, over a diagonal that marks a calibrated model. One bin for everything gives a mean confidence of 0.667 and a share right of 0.667, a gap of 0.000. Five bins show a share right of 0.750 where the confidence is 0.450, 0.750 where it is 0.675, and 0.500 where it is 0.875, for an expected calibration error of 0.250. Each prediction moves from the diagonal to its outcome, each bin bar rises to its share right, and in the practice the dividers slide to the cuts of equal-count bins. After each rest it replays further predictions: eight, four of them right, where one bin gives 0.500 and 0.500 while five bins show a share right of 0.667 where the confidence is 0.233 and 0.400 where it is 0.660, an error of 0.325, which two halves of four raise to 0.420; then twelve, seven of them right, where one bin gives 0.583 and 0.583 while five bins show 0.667 where the confidence is 0.243, 0.250 where it is 0.455, and 0.800 where it is 0.890, an error of 0.212, which three bins of four lower to 0.143"
    />
  );
}
