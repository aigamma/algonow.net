import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import rankingsJson from '../python/fixtures/rankings.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './rankFusionModel.js';

// The worked example's fusion, played at a reading pace on its own two
// rankings. The model (rankFusionModel.js) runs the same accumulation as
// solution.py on the same lists and lays every contribution on a timeline;
// the shared driver handles the canvas, the caption, and the step buttons.
// After each rest the next run fuses another pair of rankings for another
// question (python/fixtures/alternate-inputs.json, each traced by the Python
// tests from the same solution), then the lesson's own again.
export default function RankFusionViz() {
  const instances = useMemo(() => [JSON.parse(rankingsJson), ...JSON.parse(alternatesJson).map((alternate) => alternate.input)].map((data) => {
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
      ariaLabel="Reciprocal rank fusion of the keyword and vector rankings from the worked example, one contribution at a time, and of two further pairs of rankings after each rest"
    />
  );
}
