import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import answersJson from '../python/fixtures/answers.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './calibrationFitModel.js';

// The worked example's training loop, played at a reading pace on its own
// eight answers. The model (calibrationFitModel.js) runs the same gradient
// descent as solution.py and lays the epochs on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons. After each rest the
// next run plays another eight answers with their own learning rate and
// threshold (python/fixtures/alternate-inputs.json), then the lesson's own.
// Each one's trace, which the Python tests derive from the same functions, is
// in alternate-traces.json; only the tests read it, so the page stays small.
export default function CalibrationFitViz() {
  const instances = useMemo(() => [JSON.parse(answersJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Gradient descent fitting the confidence calibration curve from the worked example, epoch by epoch, and on two further sets of answers with their own learning rate and threshold after each rest. In motion, the answers drop in, the line that shipped and each curve are drawn out from the left, rings mark what each caption names, and the mark of each answer slides from its raw score down to its calibrated probability, turning amber below the threshold"
    />
  );
}
