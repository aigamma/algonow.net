import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchesJson from '../python/fixtures/batches.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './driftModel.js';

// The worked example's comparison, played at a reading pace on its own two
// batches. The model (driftModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function DriftViz() {
  const data = useMemo(() => JSON.parse(batchesJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="Yesterday's three records and today's four, shown as grids of value types, are profiled field by field into a table of the type names seen in each batch; comparing the two profiles marks channel as added, source as removed, score, label, and ms as retyped, label as only partly present, and id and text as unchanged"
    />
  );
}
