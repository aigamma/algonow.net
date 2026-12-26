import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import settingsJson from '../python/fixtures/settings.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './decoupledDecayModel.js';

// The worked example's two weights over a hundred steps, as lines: without
// decay, with the decay in the gradient as shipped, and with the decay taken
// from the weight itself, played at a reading pace. The model
// (decoupledDecayModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function DecoupledDecayViz() {
  const data = useMemo(() => JSON.parse(settingsJson), []);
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
      ariaLabel="A chart of the size of two weights over a hundred steps of training. Both start at 2.0. Without decay both stay near 1.98. With the decay in the gradient, as shipped, the weight with large gradients falls only to 1.93, and the weight with small gradients falls to 1.12. With the decay taken from the weight itself, both weights follow one line down to 1.79"
    />
  );
}
