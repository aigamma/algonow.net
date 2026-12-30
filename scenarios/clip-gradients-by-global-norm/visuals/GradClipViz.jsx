import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import gradientsJson from '../python/fixtures/gradients.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './gradClipModel.js';

// The worked example's clipping, played at a reading pace on its own two
// batches. The model (gradClipModel.js) runs the same global-norm clipping as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons. After each rest the next run
// clips another bad batch (python/fixtures/alternate-inputs.json), then the
// lesson's own. Each one's trace, which the Python tests derive from the same
// functions, is in alternate-traces.json; only the tests read it.
export default function GradClipViz() {
  const instances = useMemo(() => [JSON.parse(gradientsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Global-norm gradient clipping from the worked example: the norm, the scale, the shrunken gradients, and the parameter step. After each rest it clips another run's bad batch at a max norm of 6.5, then one at 7.0 with a learning rate of 0.2"
    />
  );
}
