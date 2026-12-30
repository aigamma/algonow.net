import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import positionsJson from '../python/fixtures/positions.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './topKTruncateModel.js';

// The worked example's truncation, played at a reading pace on its own three
// positions. The model (topKTruncateModel.js) runs the same top-k and top-p
// functions as the Python files and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons. After each
// rest the next run truncates another teacher
// (python/fixtures/alternate-inputs.json), then the lesson's own. Each one's
// trace, which the Python tests derive from the same functions, is in
// alternate-traces.json; only the tests read it.
export default function TopKTruncateViz() {
  const instances = useMemo(() => [JSON.parse(positionsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Top-k truncation of the teacher's probabilities at three positions from the worked example, position by position, then the top-p variation. In motion, the teacher's bars rise from the baseline, a ring closes in on each kept bar as its rank drops in, the kept bars grow to their renormalized values, then shrink back onto the teacher's marks for the practice, where the threshold draws across and the running mass climbs smoothly to it. After each rest it truncates a teacher's next words about orders, keeping two per position with top-p at 0.8, then one about retries, keeping four with top-p at 0.9"
    />
  );
}
