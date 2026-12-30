import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import samplesJson from '../python/fixtures/samples.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './votesModel.js';

// The worked example's majority vote, played at a reading pace on its own five
// prompts. The model (votesModel.js) runs the same normalize, tally, and
// decide as solution.py and lays the prompts on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons. After each rest the
// figure plays a further batch (alternate-inputs.json), each traced by the
// lesson's Python in alternate-traces.json: five prompts at a threshold of
// 0.80, where the three of five the lesson keeps is dropped, then four prompts
// of four samples at 0.75, where a two-two split ties and a two-one-one split
// falls short. The model draws from the trace as well as the scene, and the
// player hands its one draw function only a scene, so each input's scenes
// carry their own trace.
export default function VotesViz() {
  const instances = useMemo(() => [JSON.parse(samplesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Five prompts with five teacher samples each, the samples normalized and counted into a tally, and each prompt kept with its majority label or dropped. Each chip sends a token of its answer's colour into the tally as it is counted, the bar of that answer growing to meet it, and the threshold is drawn down the tallies, where only the kept prompts reach it. After each rest it votes on a further batch: five prompts at a threshold of 0.80, where three of five agreeing is no longer enough, then four prompts of four samples at 0.75"
    />
  );
}
