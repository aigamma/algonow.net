import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import repliesJson from '../python/fixtures/replies.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './jsonExtractModel.js';

// The worked example's brace walk, parse, and checks, played at a reading pace
// on its own six replies. The model (jsonExtractModel.js) runs the same
// functions as solution.py and lays the replies on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons. After each
// rest the next run reads another six replies
// (python/fixtures/alternate-inputs.json), then the lesson's own. Each one's
// trace, which the Python tests derive from the same functions, is in
// alternate-traces.json; only the tests read it.
export default function JsonExtractViz() {
  const instances = useMemo(() => [JSON.parse(repliesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="The brace walk, the parse, and the checks from the worked example, replayed on its six replies one at a time. After each rest it reads six more replies about accounts, shipping, and refunds, then six about billing, features, and security, each batch with the same six kinds of reply in another order"
    />
  );
}
