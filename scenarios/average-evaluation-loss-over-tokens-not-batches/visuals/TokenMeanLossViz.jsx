import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import examplesJson from '../python/fixtures/examples.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './tokenMeanLossModel.js';

// The worked example's ten examples as columns, as wide as their tokens and
// as high as their mean loss, put into batches of four, of one, and of ten,
// with the two averages as lines across them, played at a reading pace. The
// model (tokenMeanLossModel.js) runs the same functions as solution.py and
// lays the steps on a timeline. After each rest it plays two further sets of
// examples (alternate-inputs.json), each traced by the Python suite. The
// shared driver handles the canvas, the caption, the step buttons, and the
// change of input.
export default function TokenMeanLossViz() {
  const instances = useMemo(() => [JSON.parse(examplesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Ten examples in three batches, drawn as bars that are as wide as their tokens and as high as their mean loss: 46 tokens at 2.88, 224 tokens at 2.14, and 380 tokens at 1.87. A dotted line marks the mean of the three batch means, 2.2943, which is what shipped. A solid line marks the mean loss of a token, 2.0334. A table gives both for three batch sizes: 2.4300 and 2.0334 for batches of 1, 2.2943 and 2.0334 for batches of 4, and 2.0334 twice for one batch of 10. After each rest the figure replays two further sets of ten examples, shortest first. First, a code assistant evaluated on ten held-out functions from 12 to 240 tokens: in batches of four, 70 tokens at 2.71, 216 tokens at 2.07, and 370 tokens at 1.65; what shipped reports 2.1453, and the mean loss of a token is 1.9034. Then a support assistant evaluated on ten held-out tickets from 20 to 150 tokens: in batches of four, 119 tokens at 2.90, 263 tokens at 2.27, and 260 tokens at 1.94; what shipped reports 2.3705, and the mean loss of a token is 2.2533"
    />
  );
}
