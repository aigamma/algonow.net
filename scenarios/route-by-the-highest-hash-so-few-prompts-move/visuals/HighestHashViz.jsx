import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import promptsJson from '../python/fixtures/prompts.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './highestHashModel.js';

// Twelve prompts as rows and the replicas as columns, twice: routed by the
// remainder of a hash, and by the highest hash. A fifth replica is added, and
// the prompts that go elsewhere slide to their new column, nine in the first
// picture and two in the second, played at a reading pace. The model
// (highestHashModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function HighestHashViz() {
  const data = useMemo(() => JSON.parse(promptsJson), []);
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
      ariaLabel="Two pictures of the same twelve prompts, each with a row for a prompt and a column for each of five replicas, node1 to node5. A square stands in the column of the replica that a prompt goes to. In the first picture, by remainder, nine of the twelve squares are red and have moved to another column after node5 was added, with a small square where each one was. In the second picture, by highest hash, two squares are red, and both have moved to the column of node5: meeting-notes and code-review. The other ten stand where they stood"
    />
  );
}
