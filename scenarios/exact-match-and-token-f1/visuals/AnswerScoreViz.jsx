import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import answersJson from '../python/fixtures/answers.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './answerScoreModel.js';

// The worked example's scoring, played at a reading pace on its own five
// answer pairs. The model (answerScoreModel.js) runs the same normalize,
// exact match, and token F1 as solution.py and lays the pairs on a timeline;
// the shared driver handles the canvas, the caption, and the step buttons.
// After each rest the next run plays another five pairs with their own
// acceptable gold answers (python/fixtures/alternate-inputs.json), then the
// lesson's own. Each one's trace, which the Python tests derive from the same
// functions, is in alternate-traces.json; only the tests read it.
export default function AnswerScoreViz() {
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
      ariaLabel="Exact match and token F1 computed pair by pair on the worked example's five answers. In motion, the pairs drop into a list and are ringed one by one, the tokens rise in as chips, the links grow from model to gold tokens one after another, the badge drops in and each pair's bar grows, the running lines drop in as they change, the outro rings the rescued pairs and the partial credit, and the practice grows e3's bar to one. After each rest it plays two other sets of five answers with their own gold answers"
    />
  );
}
