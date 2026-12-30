import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import candidatesJson from '../python/fixtures/candidates.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './mmrModel.js';

// The worked example's greedy loop, played at a reading pace on its own six
// candidates. The model (mmrModel.js) runs the same rounds as solution.py and
// lays the picks on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the next run diversifies
// another retrieval (python/fixtures/alternate-inputs.json), then the lesson's
// own. Each one's trace, which the Python tests derive from the same
// functions, is in alternate-traces.json; only the tests read it.
export default function MmrViz() {
  const instances = useMemo(() => [JSON.parse(candidatesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Maximal marginal relevance picking three of six chunks from the worked example, one round at a time. In motion, lines from each remaining row to the selected chunks show which one sets its penalty, rings mark each best pick and each landing, and in the practice red lines show the source that blocks each chip. After each rest it diversifies the chunks retrieved for refund order, then those for restore backup at a lambda of 0.6, where again the top three by relevance are copies of one paragraph"
    />
  );
}
