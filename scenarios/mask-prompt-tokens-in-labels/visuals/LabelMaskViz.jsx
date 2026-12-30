import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import examplesJson from '../python/fixtures/examples.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelMaskModel.js';

// The worked example's label building, played at a reading pace on its own
// three examples. The model (labelMaskModel.js) runs the same encode,
// build_labels, and pad_batch as solution.py and lays the rows on a timeline;
// the shared driver handles the canvas, the caption, and the step buttons.
// After each rest the figure plays a further batch (alternate-inputs.json),
// each traced by the lesson's Python in alternate-traces.json: three order
// questions under a maximum of eight positions, where every row drops prompt
// tokens, then three sign-in questions under a maximum of nine, where only the
// twelve-position third row drops and the first keeps a pad. The model draws
// from the trace as well as the scene, and the player hands its one draw
// function only a scene, so each input's scenes carry their own trace.
export default function LabelMaskViz() {
  const instances = useMemo(() => [JSON.parse(examplesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Three training rows of token ids with their labels: minus one hundred over the prompt and the padding, the ids over the completion and the end-of-sequence token. The boxes drop in row by row; in each example the ids come down out of their words and each completion id is copied down into its label while minus one hundred drops into each prompt label; the pads slide in from the right and the mask digits drop in; in the count each trained label sends a token to the total; what shipped carries each prompt id down into its label and back up; and in the practice the dropped boxes fall away while the rest slide left. After each rest it labels a further batch: three order questions under a maximum of eight positions, then three sign-in questions under a maximum of nine"
    />
  );
}
