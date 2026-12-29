import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import configsJson from '../python/fixtures/configs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './paretoFrontModel.js';

// The worked example's eight configurations as points by cost and accuracy,
// the front of the ones that no other one beats, and the two choices, played
// at a reading pace. The model (paretoFrontModel.js) runs the same functions
// as solution.py and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function ParetoFrontViz() {
  const data = useMemo(() => JSON.parse(configsJson), []);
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
      ariaLabel="A plot of eight configurations, with the cost for a thousand requests to the right and the accuracy upward. Six of them form a front that rises with the cost: small, small-rag, small-rag-8k, medium, medium-rag, and large-rag. Two are marked as beaten on both counts by medium-rag: medium-rag-8k and large. A ring marks the configuration that was taken as shipped, large-rag, the most accurate one at 6.10. Another ring marks medium-rag, the cheapest configuration on the front that reaches an accuracy of 85, at 1.90. The points rise into place, the cheapest first, a line sweeps down to the most accurate one, and a dot walks the front until it reaches the target"
    />
  );
}
