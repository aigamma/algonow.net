import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import examplesJson from '../python/fixtures/examples.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './klDivergenceModel.js';

// The worked example's divergence arithmetic, played at a reading pace on its
// own four examples. The model (klDivergenceModel.js) runs the same functions
// as solution.py and lays the examples on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons. After each rest the
// next run scores another set of examples (python/fixtures/alternate-inputs.json),
// then the lesson's own. Each one's trace, which the Python tests derive from
// the same functions, is in alternate-traces.json; only the tests read it.
export default function KlDivergenceViz() {
  const instances = useMemo(() => [JSON.parse(examplesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="KL divergence from the teacher to the student computed for the worked example's four routing examples, then ranked worst first. In motion, each divergence grows into the panel as a bar, the examples move one at a time into worst-first order, and rings mark each example's largest term, the part of e2 past the 0.2 line, and the access route where e2's teacher and student part. After each rest it scores four moderation examples, then four intent examples"
    />
  );
}
