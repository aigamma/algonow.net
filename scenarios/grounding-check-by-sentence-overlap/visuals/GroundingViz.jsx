import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import answerJson from '../python/fixtures/answer.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './groundingModel.js';

// The worked example's grounding check, played at a reading pace on its own
// three chunks and four sentences. The model (groundingModel.js) runs the same
// splitting, word sets, and scores as solution.py and lays the sentences on a
// timeline; the shared driver handles the canvas, the caption, and the step
// buttons. After each rest the next run checks another runbook answer
// (python/fixtures/alternate-inputs.json), then the lesson's own. Each one's
// trace, which the Python tests derive from the same functions, is in
// alternate-traces.json; only the tests read it.
export default function GroundingViz() {
  const instances = useMemo(() => [JSON.parse(answerJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="The grounding check from the worked example, sentence by sentence: content words, support scores against three chunks, and the verdict. In motion, the chunks and sentences drop into place, the shipped check rings each citation, the content words rise in as chips, the score bars grow, each link grows along its curve to the best chunk and the verdict is stamped down; the outro rings each verdict in turn, and the practice rings sentence 2's citation and its best chunk as its miscited stamp drops in. After each rest it checks an answer about restoring a database at threshold 0.5, where sentence 2 is the invented step and sentence 4 is miscited, then one about rolling back a deploy at threshold 0.7, where sentence 1 is invented and sentence 3 is miscited"
    />
  );
}
