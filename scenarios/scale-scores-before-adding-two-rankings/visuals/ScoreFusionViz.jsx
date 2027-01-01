import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import scoresJson from '../python/fixtures/scores.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './scoreFusionModel.js';

// The worked example's seven chunks with their two scores, and the sum of
// the two as shipped and with the rule, played at a reading pace. The model
// (scoreFusionModel.js) runs the same functions as solution.py and lays the
// steps on a timeline. After each rest it plays two further searches
// (alternate-inputs.json), each traced by the Python suite. The shared driver
// handles the canvas, the caption, the step buttons, and the change of input.
export default function ScoreFusionViz() {
  const instances = useMemo(() => [JSON.parse(scoresJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Seven chunks, c1 to c7, each with a keyword score and a vector similarity, and two bar charts of their sums. On the left the scores are added as they come: the bar of every chunk is nearly all keyword score, the part of the similarity is a sliver, and the first three chunks are c1, c2, and c3, the keyword order. On the right each list is brought to the scale from 0 to 1 before the sum: the two parts are of like size, and the first three chunks are c2, c1, and c6. The chunks that answer the question are c2 and c6. In motion, the rows drop in and white rings mark the chunks in both lists, the bars grow while rings mark the highest scores and the two ends of each scale, the sums and places drop in, the answer dots grow, rings mark the answers among the first three and the one left sixth, the bottom lines rise in, and the practice rings the names of its first three. After each rest the figure replays two further searches. First, a shop's help search, whether a gift can be returned without the receipt, over seven chunks, r11 to r17: the keyword search scores five of them and the vector search four, r11 and r14 in both. As shipped the first three are r11, r12, and r13, the keyword order, with 1 of the 3 answering chunks, r11, while r16, the best of the vector list, is sixth and r17 seventh. With the rule the first three are r11, r16, and r12, with 2 of the 3; and in its practice, with how lately each chunk was updated and the weights 0.35, 0.4, and 0.25, they are r11, r16, and r17. Then an HR handbook's search for how many weeks of parental leave there are, over hr201 to hr207: the keyword search scores six of them and the vector search five, four in both. As shipped the first three are hr201, hr202, and hr203, with 1 of the 2 answering chunks, hr203, while hr205, which both searches found, is fifth. With the rule the first three are hr203, hr205, and hr201, with both; and in its practice, with the weights 0.3, 0.5, and 0.2, they are hr205, hr203, and hr207"
    />
  );
}
