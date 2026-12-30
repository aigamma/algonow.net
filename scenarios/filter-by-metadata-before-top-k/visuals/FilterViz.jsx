import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import indexJson from '../python/fixtures/index.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './filterModel.js';

// The worked example's two orders of the same two steps, played at a reading
// pace on its own ten chunks, then after each rest on two further indexes. The
// model (filterModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function FilterViz() {
  const instances = useMemo(() => [JSON.parse(indexJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Ten chunks of a shared index ranked by score for one query, each tagged with its workspace. Taking the best three of everything and then filtering leaves one chunk for the workspace acme, two for globex, and none for initech. Filtering first and then ranking returns three chunks for acme, three for globex, and two for initech. The chunks that each result keeps fly from the ranking to their slots, and the filter scans the list before the ranking. After each rest it replays further indexes: eleven chunks in four workspaces, where the best four of everything leave harbor two of the four it wants, lumen and nimbus one each, and quarry none, though quarry's three chunks rank fifth, seventh, and tenth, while filtering first returns all four of harbor's chunks and every chunk of the others, and three times as many fetched is the smallest factor that works for every workspace; then eight chunks in three workspaces, where the best two leave cobalt one, willow none, and ember one, while filtering first returns two for each, and the smallest factor that works is four"
    />
  );
}
