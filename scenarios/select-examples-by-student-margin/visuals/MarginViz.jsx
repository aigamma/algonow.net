import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import candidatesJson from '../python/fixtures/candidates.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './marginModel.js';

// The worked example's margin selection, played at a reading pace on its own
// eight prompts. The model (marginModel.js) runs the same score and select as
// solution.py and lays the prompts on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons. After each rest the figure
// plays a further batch (alternate-inputs.json), each traced by the lesson's
// Python in alternate-traces.json: nine prompts for a budget of two, where two
// margins tie on the budget line, then eight prompts for a budget of three,
// where no two tie. The model draws from the trace as well as the scene, and
// the player hands its one draw function only a scene, so each input's scenes
// carry their own trace.
export default function MarginViz() {
  const instances = useMemo(() => [JSON.parse(candidatesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Eight unlabeled prompts, each with three route probabilities as dots on a line, the margin between the top two bracketed, the rows sorted by margin, and the three smallest sent to the teacher. After each rest it ranks a further batch: nine prompts for a budget of two, where two margins tie on the budget line, then eight prompts for a budget of three"
    />
  );
}
