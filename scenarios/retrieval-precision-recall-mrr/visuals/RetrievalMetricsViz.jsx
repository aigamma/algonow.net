import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import queriesJson from '../python/fixtures/queries.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './retrievalMetricsModel.js';

// The worked example's metrics, played at a reading pace on its own four
// queries. The model (retrievalMetricsModel.js) runs the same functions as
// solution.py and practice_answer.py and lays the rankings on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons. After
// each rest the next run scores another set of questions
// (python/fixtures/alternate-inputs.json), then the lesson's own. Each one's
// trace, which the Python tests derive from the same functions, is in
// alternate-traces.json; only the tests read it.
export default function RetrievalMetricsViz() {
  const instances = useMemo(() => [JSON.parse(queriesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Precision at three, recall at three, and reciprocal rank scored for the old and the new ranking of each query in the worked example. In motion, the slots drop into their rows, a bright border closes in on each first hit, each relevant chunk travels from its slot in the old ranking to its slot in the new one, the table rows drop in as they are scored, and in the practice each old hit travels to the earlier position where the new ranking put it. After each rest it scores four deploy questions, then three billing questions"
    />
  );
}
