import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import logitsJson from '../python/fixtures/logits.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './distillationModel.js';

// The worked example's softmax and losses, played at a reading pace on its
// own three examples. The model (distillationModel.js) runs the same
// arithmetic as solution.py on the same logits and lays the steps on a
// timeline; the shared LessonTimelineViz drives the canvas, the caption, and
// the step buttons. After each rest the next run plays three other tickets
// for the same four classes, with their own logits, temperature and alpha
// (python/fixtures/alternate-inputs.json), then the lesson's own. Each one's
// trace, which the Python tests derive from the same functions, is in
// alternate-traces.json; only the tests read it, so the page stays small.
export default function DistillationViz() {
  const instances = useMemo(() => [JSON.parse(logitsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="The teacher's logits from the worked example turning into probabilities at temperature one and two, the student's distribution beside them, and the soft, hard, and blended losses. In motion, the panels drop in and each hard label grows across its track, rings mark example 1's near and far miss, each gold probability is ringed as the bars morph, rings mark example 3's outage and access as the bars soften, the losses drop in, example 3's panel and hard loss are ringed, the blended losses drop in one by one, and the last step rings the temperature and alpha. After each rest it plays three other tickets with their own logits, temperature and alpha"
    />
  );
}
