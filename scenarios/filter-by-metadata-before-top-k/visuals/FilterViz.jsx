import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import indexJson from '../python/fixtures/index.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './filterModel.js';

// The worked example's two orders of the same two steps, played at a reading
// pace on its own ten chunks. The model (filterModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function FilterViz() {
  const data = useMemo(() => JSON.parse(indexJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace), [trace]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="Ten chunks of a shared index ranked by score for one query, each tagged with its workspace. Taking the best three of everything and then filtering leaves one chunk for the workspace acme, two for globex, and none for initech. Filtering first and then ranking returns three chunks for acme, three for globex, and two for initech. The chunks that each result keeps fly from the ranking to their slots, and the filter scans the list before the ranking"
    />
  );
}
