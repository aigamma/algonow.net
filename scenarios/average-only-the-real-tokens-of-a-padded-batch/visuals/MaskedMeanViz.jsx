import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchJson from '../python/fixtures/batch.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './maskedMeanModel.js';

// Three texts in one batch, a line each: the name and the vectors that
// the model writes for its tokens. Then the pads that fill every row up
// to the six places of the longest text, dim, each with the vector that
// the model writes at a pad. In red, as shipped, the mean of each whole
// row, with a red box where it is not the mean of the real tokens. Then
// the mask under every vector, a 1 or a 0, and in green the rule: the
// mean where the mask is 1. Then the query, which is embedded alone, and
// its closest text both ways. Amber shows the practice variation, the dot
// product of vectors with a length of one. Played at a reading pace. The
// model (maskedMeanModel.js) is a JavaScript port of solution.py and
// really takes the means in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function MaskedMeanViz() {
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
      ariaLabel="Three help pages go to an embedding model as one batch: reset a password with 2 tokens, billing and plans with 6, and export your data with 3. The model writes a vector of two numbers for every token. A batch is a table, so every row is filled up with pads to the six places of the longest text, and the model writes a vector at a pad too, here minus 2.0 and 2.0. Seven of eighteen places hold a pad. As shipped the vector of a text is the mean of its whole row: reset a password, with 2 real tokens and 4 pads, gets 0.00 and 1.67. With a batch comes a mask, a 1 for each real token and a 0 for each pad, and the rule takes the mean only where the mask is 1: reset a password gets 4.00 and 1.00, the vector it has alone. The page billing and plans has no pads and the same vector both ways, 3.00 and 3.00. The query is embedded alone and has the vector 4.00 and 1.00. As shipped its closest text is billing and plans, with a cosine of 0.86, and reset a password has 0.24. With the rule the closest text is reset a password, with a cosine of 1.00. In the practice variation the vectors are given a length of one, so that the dot product is the cosine: as kept the largest dot product is that of billing and plans, 30.00, and with a length of one it is that of reset a password, 1.00. In motion, every vector drops into its place as the batch is filled, and a text's name comes with its first token. Before each mean as shipped a red line is drawn out under its whole row, pads and all, and before each mean of the rule a green line under its real tokens only; each line fades once its mean has dropped in. Once the mask is said, a ring closes on the pads of the first row and then of the third. With the query, a red ring closes on the mean as shipped of billing and plans and then a green ring on the mean of the rule of reset a password."
    />
  );
}
