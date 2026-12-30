import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import documentJson from '../python/fixtures/document.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './windowChunksModel.js';

// The worked example's sliding-window chunker, played at a reading pace on its
// own document. The model (windowChunksModel.js) runs the same chunk_words
// function as solution.py and lays the windows on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons. After each
// rest the figure plays a further document (alternate-inputs.json), each traced
// by the lesson's Python in alternate-traces.json: a lagging consumer chunked
// ten words at a time with an overlap of three, where a six-word instruction
// finds a home by its position, then a database failover chunked fourteen at a
// time with an overlap of six, where a five-word instruction is inside the
// guarantee. The model draws from the trace as well as the scene, and the
// player hands its one draw function only a scene, so each input's scenes
// carry their own trace.
export default function WindowChunksViz() {
  const instances = useMemo(() => [JSON.parse(documentJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Five twelve-word windows sliding eight words at a time over a thirty-nine word paragraph, their four-word overlaps hatched, the instruction span landing whole in the third window. Each window's bar grows with its positions riding its end, the shared words slide down out of the window before, and the green expansion grows from the hit across its two neighbours. After each rest it chunks a further runbook paragraph: ten-word windows with an overlap of three over a lagging consumer, then fourteen-word windows with an overlap of six over a database failover, each cutting its instruction at the no-overlap boundary"
    />
  );
}
