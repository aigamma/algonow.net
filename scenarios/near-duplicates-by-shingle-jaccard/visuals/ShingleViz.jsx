import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './shingleModel.js';

// The worked example's shingle comparison, played at a reading pace on its own
// five records. The model (shingleModel.js) runs the same shingles, Jaccard,
// and first-kept walk as solution.py and lays the pairs on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons. After
// each rest the figure plays a further set of five support answers
// (alternate-inputs.json), each traced by the lesson's Python in
// alternate-traces.json: password-reset answers at a threshold of 0.60, where a
// one-word change is still dropped and the fragment stays, then cache-clearing
// answers in shingles of four words, where the fragment is long enough to go
// and three near-copies leave two records. The model draws from the trace as
// well as the scene, and the player hands its one draw function only a scene,
// so each input's scenes carry their own trace.
export default function ShingleViz() {
  const instances = useMemo(() => [JSON.parse(recordsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Five records scored pair by pair with Jaccard similarity over word shingles, the near-duplicate pairs turning red, then the walk that keeps the first record of each group, each similarity travelling from the division into its cell and each tag dropping in after outlines mark the cells compared. After each rest it scores a further set of five support answers: password-reset answers at a threshold of 0.60, then cache-clearing answers in shingles of four words, where three near-copies go"
    />
  );
}
