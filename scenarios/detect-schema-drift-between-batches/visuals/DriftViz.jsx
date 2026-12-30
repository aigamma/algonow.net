import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchesJson from '../python/fixtures/batches.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './driftModel.js';

// The worked example's comparison, played at a reading pace on its own two
// batches. The model (driftModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the figure compares further
// batches (alternate-inputs.json), each traced by the lesson's Python in
// alternate-traces.json: a field added that only some of today's records
// carry and a score that is None, then no rename at all, a field only partial
// with its type unchanged, and a word where the last score should be.
export default function DriftViz() {
  const instances = useMemo(() => [JSON.parse(batchesJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Yesterday's three records and today's four, shown as grids of value types, are profiled field by field into a table of the type names seen in each batch; comparing the two profiles marks channel as added, source as removed, score, label, and ms as retyped, label as only partly present, and id and text as unchanged. The records drop into the grids; as each record is read an amber frame moves to it and each type name it adds to a field travels from its cell to that field in the table; each comparison reads its rows from left to right before the verdict drops in; and the filter on score goes down the score column of today's batch to the text value in record b2, where it stops. After each rest it compares further batches: a lang field that only two of today's three records carry, marked added and partial, and a score that is None, where the filter stops; then labels that became numbers, a latency that became whole numbers, a source missing from one record, marked partial alone, and the word high in the last score"
    />
  );
}
