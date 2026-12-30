import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import gradesJson from '../python/fixtures/grades.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './kappaModel.js';

// The worked example's kappa computation, played at a reading pace on its own
// ten graded answers. The model (kappaModel.js) runs the same kappa function as
// solution.py and lays the pairs on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons. After each rest the figure plays a
// further batch (alternate-inputs.json), each traced by the lesson's Python in
// alternate-traces.json: a lenient judge with ninety percent agreement, then a
// batch where the human passes nine in ten, so the lesson's eighty percent gives
// a lower kappa and a judge that passes everything would agree more often.
// The model draws from the trace as well as the scene, and the player hands its
// one draw function only a scene, so each input's scenes carry their own trace.
export default function KappaViz() {
  const instances = useMemo(() => [JSON.parse(gradesJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => ({ ...sceneAt(timeline, trace, seconds), trace }) };
  }), []);
  const draw = useMemo(() => (ctx, scene) => drawScene(ctx, scene, scene.trace), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={draw}
      ariaLabel="Ten graded answers landing in a two by two agreement table, then the observed agreement, the chance agreement, and Cohen's kappa. After each rest it grades ten more answers with a lenient judge that agrees on nine, kappa substantial, then ten where the human passes nine, so agreement on eight gives a lower kappa and a judge that passes everything would agree on nine"
    />
  );
}
